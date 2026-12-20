#include "RimeHUD.h"
#include "RimeEnemy.h"
#include "RimeGameMode.h"
#include "RimeInteractable.h"
#include "RimePlayer.h"

#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"

void ARimeHUD::Centered(const FString& Text, const FLinearColor& Color, float Y, float Scale)
{
	UFont* Font = GEngine->GetLargeFont();
	float TW = 0.f, TH = 0.f;
	GetTextSize(Text, TW, TH, Font, Scale);
	// Dark drop-shadow so text reads against a bright sky.
	DrawText(Text, FLinearColor(0.f, 0.f, 0.f, Color.A * 0.8f), (Canvas->ClipX - TW) * 0.5f + 2.f, Y + 2.f, Font, Scale);
	DrawText(Text, Color, (Canvas->ClipX - TW) * 0.5f, Y, Font, Scale);
}

void ARimeHUD::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas || !GEngine)
	{
		return;
	}
	const ARimePlayer* P = Cast<ARimePlayer>(GetOwningPawn());
	const ARimeGameMode* GM = GetWorld() ? GetWorld()->GetAuthGameMode<ARimeGameMode>() : nullptr;
	if (!P || !GM)
	{
		return;
	}

	const float W = Canvas->ClipX;
	const float H = Canvas->ClipY;
	const float S = FMath::Max(H / 1080.f, 0.5f);   // UI scale
	UFont* Font = GEngine->GetLargeFont();
	const FLinearColor Ice(0.75f, 0.92f, 1.f);
	const FLinearColor Gold(1.f, 0.85f, 0.35f);
	const FLinearColor Ink(0.f, 0.f, 0.f, 0.6f);

	// Damage vignette.
	const float Hurt = FMath::Clamp(1.f - P->Health / P->MaxHealth, 0.f, 1.f) * 0.35f + P->HurtTime * 0.4f;
	if (Hurt > 0.01f)
	{
		DrawRect(FLinearColor(0.6f, 0.f, 0.f, FMath::Min(Hurt, 0.6f)), 0.f, 0.f, W, H);
	}
	if (P->ParryFlash > 0.f)
	{
		DrawRect(FLinearColor(1.f, 0.95f, 0.6f, P->ParryFlash * 0.35f), 0.f, 0.f, W, H);
	}

	if (GM->bGameOver)
	{
		DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.6f), 0.f, 0.f, W, H);
		Centered(TEXT("THE VIGIL ENDS"), FLinearColor(0.9f, 0.2f, 0.2f), H * 0.32f, 4.f * S);
		Centered(FString::Printf(TEXT("You held until wave %d  -  %d slain"), GM->Wave, GM->Kills), Ice, H * 0.46f, 2.f * S);
		Centered(TEXT("Press ENTER to stand watch again"), FLinearColor::White, H * 0.56f, 1.6f * S);
		return;
	}

	const FRimeWeaponState& Wpn = P->GetWeapon();
	const ERimeWeaponType Type = Wpn.Type();

	// Crosshair + hit marker. Melee gets a small dot instead of a cross.
	const float CX = W * 0.5f, CY = H * 0.5f;
	const FLinearColor Cross = P->HitMarkerTime > 0.f ? FLinearColor(1.f, 0.3f, 0.2f) : FLinearColor(1.f, 1.f, 1.f, 0.85f);
	if (Type == ERimeWeaponType::Dagger || Type == ERimeWeaponType::SwordShield)
	{
		const float Dot = (P->HitMarkerTime > 0.f ? 8.f : 5.f) * S;
		DrawRect(Cross, CX - Dot * 0.5f, CY - Dot * 0.5f, Dot, Dot);
	}
	else
	{
		// The gap closes as the bow is drawn.
		const float Gap = (P->HitMarkerTime > 0.f ? 9.f : 6.f) * S + (Type == ERimeWeaponType::Bow ? (1.f - P->Draw) * 16.f * S : 0.f);
		const float Len = 9.f * S, Th = 2.f * S;
		DrawRect(Cross, CX - Gap - Len, CY - Th * 0.5f, Len, Th);
		DrawRect(Cross, CX + Gap, CY - Th * 0.5f, Len, Th);
		DrawRect(Cross, CX - Th * 0.5f, CY - Gap - Len, Th, Len);
		DrawRect(Cross, CX - Th * 0.5f, CY + Gap, Th, Len);
	}

	if (P->ParryFlash > 0.f)
	{
		Centered(TEXT("PARRY!"), FLinearColor(1.f, 0.9f, 0.4f, FMath::Clamp(P->ParryFlash * 3.f, 0.f, 1.f)), H * 0.38f, 3.2f * S);
	}
	else if (P->bBlocking)
	{
		Centered(TEXT("guarding"), FLinearColor(0.7f, 0.85f, 1.f, 0.8f), H * 0.56f, 1.2f * S);
	}

	// Wave (top-left), points (bottom-left).
	DrawText(FString::Printf(TEXT("WAVE %d"), FMath::Max(GM->Wave, 1)), FLinearColor(1.f, 0.3f, 0.2f), 30.f * S, 24.f * S, Font, 2.6f * S);
	DrawText(FString::Printf(TEXT("Foes left: %d"), GM->Alive + GM->ToSpawn), Ice, 32.f * S, 78.f * S, Font, 1.2f * S);
	DrawText(GM->GetClockText(), Ice, 32.f * S, 104.f * S, Font, 1.1f * S);
	DrawText(FString::Printf(TEXT("%d"), P->Points), Gold, 30.f * S, H - 120.f * S, Font, 2.6f * S);

	// Health bar.
	const float BarW = 300.f * S, BarH = 16.f * S, BarX = 30.f * S, BarY = H - 56.f * S;
	DrawRect(Ink, BarX - 3.f, BarY - 3.f, BarW + 6.f, BarH + 6.f);
	DrawRect(FLinearColor(0.85f, 0.12f, 0.15f), BarX, BarY, BarW * P->Health / P->MaxHealth, BarH);

	// Weapon name and its resource (bottom-right).
	FString Detail;
	FLinearColor DetailCol = FLinearColor::White;
	switch (Type)
	{
	case ERimeWeaponType::Bow:
		Detail = FString::Printf(TEXT("%d arrows"), Wpn.Ammo);
		break;
	case ERimeWeaponType::Crossbow:
		Detail = P->ReloadTimer > 0.f ? FString(TEXT("cranking...")) : FString::Printf(TEXT("%d bolts"), Wpn.Ammo);
		break;
	case ERimeWeaponType::Staff:
		Detail = FString::Printf(TEXT("mana %d"), FMath::RoundToInt(P->Mana));
		break;
	case ERimeWeaponType::SwordShield:
		Detail = TEXT("hold right mouse to guard");
		break;
	default:
		Detail = TEXT("hold to stab");
		break;
	}
	if ((Type == ERimeWeaponType::Bow || Type == ERimeWeaponType::Crossbow) && Wpn.Ammo == 0)
	{
		DetailCol = FLinearColor(1.f, 0.3f, 0.3f);
	}
	{
		const FString Name = FString::Printf(TEXT("%s%s"), Wpn.bForged ? TEXT("Tempered ") : TEXT(""), RimeWeapon(Wpn.Def).Name);
		float TW = 0.f, TH = 0.f;
		GetTextSize(Detail, TW, TH, Font, 2.f * S);
		DrawText(Detail, DetailCol, W - TW - 30.f * S, H - 96.f * S, Font, 2.f * S);
		GetTextSize(Name, TW, TH, Font, 1.4f * S);
		DrawText(Name, Wpn.bForged ? Ice : RimeWeapon(Wpn.Def).Color, W - TW - 30.f * S, H - 128.f * S, Font, 1.4f * S);
	}

	// Slot pips.
	for (int32 i = 0; i < RimeSlotCount; ++i)
	{
		const FRimeWeaponState& Slot = P->GetSlot(i);
		const float PX = W - (30.f + (RimeSlotCount - i) * 34.f) * S;
		const float PY = H - 52.f * S;
		DrawRect(Ink, PX - 2.f, PY - 2.f, 28.f * S + 4.f, 18.f * S + 4.f);
		if (Slot.IsValid())
		{
			FLinearColor C = RimeWeapon(Slot.Def).Color;
			C.A = (i == P->GetCurrentSlot()) ? 1.f : 0.35f;
			DrawRect(C, PX, PY, 28.f * S, 18.f * S);
		}
	}

	// Staff mana bar / bow draw bar sit just under the crosshair.
	if (Type == ERimeWeaponType::Staff || (Type == ERimeWeaponType::Bow && P->Draw > 0.f))
	{
		const float Frac = Type == ERimeWeaponType::Staff ? P->Mana / 100.f : P->Draw;
		const FLinearColor C = Type == ERimeWeaponType::Staff ? FLinearColor(1.f, 0.5f, 0.15f) : FLinearColor(0.5f, 0.95f, 0.4f);
		const float MW = 160.f * S, MH = 7.f * S;
		DrawRect(Ink, CX - MW * 0.5f - 2.f, CY + 46.f * S - 2.f, MW + 4.f, MH + 4.f);
		DrawRect(C, CX - MW * 0.5f, CY + 46.f * S, MW * FMath::Clamp(Frac, 0.f, 1.f), MH);
	}

	// Boss bar.
	if (const ARimeEnemy* Boss = GM->Boss.Get())
	{
		const float BW = W * 0.5f, BX = W * 0.25f, BY = 60.f * S, BH = 18.f * S;
		Centered(Boss->GetStats().Name, Gold, BY - 34.f * S, 1.6f * S);
		DrawRect(Ink, BX - 3.f, BY - 3.f, BW + 6.f, BH + 6.f);
		DrawRect(Boss->GetStats().Color, BX, BY, BW * Boss->GetHealthFraction(), BH);
	}

	// Banner / intermission.
	if (GM->BannerTime > 0.f)
	{
		FLinearColor C = Ice;
		C.A = FMath::Clamp(GM->BannerTime, 0.f, 1.f);
		Centered(GM->Banner, C, H * 0.2f, 2.6f * S);
	}
	else if (GM->Intermission > 0.f && GM->Wave > 0)
	{
		Centered(FString::Printf(TEXT("Next wave in %d"), FMath::CeilToInt(GM->Intermission)), Ice, H * 0.2f, 1.6f * S);
	}
	if (GM->Wave == 0)
	{
		Centered(TEXT("WASD move   Shift sprint   Space jump   LMB attack   RMB guard   Q / 1-3 swap   E buy"), FLinearColor::White, H * 0.8f, 1.3f * S);
	}

	// Interact prompt.
	if (const ARimeInteractable* Focus = P->GetFocus())
	{
		Centered(Focus->GetPrompt(P), FLinearColor::White, H * 0.62f, 1.6f * S);
	}
}
