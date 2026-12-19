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

	// Damage vignette.
	const float Hurt = FMath::Clamp(1.f - P->Health / P->MaxHealth, 0.f, 1.f) * 0.35f + P->HurtTime * 0.4f;
	if (Hurt > 0.01f)
	{
		DrawRect(FLinearColor(0.6f, 0.f, 0.f, FMath::Min(Hurt, 0.6f)), 0.f, 0.f, W, H);
	}

	if (GM->bGameOver)
	{
		DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.6f), 0.f, 0.f, W, H);
		Centered(TEXT("THE VIGIL ENDS"), FLinearColor(0.9f, 0.2f, 0.2f), H * 0.32f, 4.f * S);
		Centered(FString::Printf(TEXT("You held until wave %d  -  %d slain"), GM->Wave, GM->Kills), Ice, H * 0.46f, 2.f * S);
		Centered(TEXT("Press ENTER to stand watch again"), FLinearColor::White, H * 0.56f, 1.6f * S);
		return;
	}

	// Crosshair + hit marker.
	const float CX = W * 0.5f, CY = H * 0.5f;
	const FLinearColor Cross = P->HitMarkerTime > 0.f ? FLinearColor(1.f, 0.3f, 0.2f) : FLinearColor(1.f, 1.f, 1.f, 0.85f);
	const float Gap = (P->HitMarkerTime > 0.f ? 9.f : 6.f) * S, Len = 9.f * S, Th = 2.f * S;
	DrawRect(Cross, CX - Gap - Len, CY - Th * 0.5f, Len, Th);
	DrawRect(Cross, CX + Gap, CY - Th * 0.5f, Len, Th);
	DrawRect(Cross, CX - Th * 0.5f, CY - Gap - Len, Th, Len);
	DrawRect(Cross, CX - Th * 0.5f, CY + Gap, Th, Len);

	// Wave (top-left), points (bottom-left).
	DrawText(FString::Printf(TEXT("WAVE %d"), FMath::Max(GM->Wave, 1)), FLinearColor(0.9f, 0.25f, 0.2f), 30.f * S, 24.f * S, Font, 2.6f * S);
	DrawText(FString::Printf(TEXT("Foes left: %d"), GM->Alive + GM->ToSpawn), Ice, 32.f * S, 78.f * S, Font, 1.2f * S);
	DrawText(FString::Printf(TEXT("%d"), P->Points), Gold, 30.f * S, H - 120.f * S, Font, 2.6f * S);

	// Health bar.
	const float BarW = 300.f * S, BarH = 16.f * S, BarX = 30.f * S, BarY = H - 56.f * S;
	DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.55f), BarX - 2.f, BarY - 2.f, BarW + 4.f, BarH + 4.f);
	DrawRect(FLinearColor(0.75f, 0.12f, 0.12f), BarX, BarY, BarW * P->Health / P->MaxHealth, BarH);

	// Weapon + ammo (bottom-right).
	const FRimeWeaponState& Wpn = P->GetWeapon();
	if (Wpn.IsValid())
	{
		const FString Name = FString::Printf(TEXT("%s%s"), Wpn.bForged ? TEXT("Tempered ") : TEXT(""), RimeWeapon(Wpn.Def).Name);
		const FString Ammo = P->ReloadTimer > 0.f ? FString(TEXT("reloading...")) : FString::Printf(TEXT("%d / %d"), Wpn.Mag, Wpn.Reserve);
		float TW = 0.f, TH = 0.f;
		GetTextSize(Ammo, TW, TH, Font, 2.6f * S);
		DrawText(Ammo, Wpn.Mag == 0 ? FLinearColor(1.f, 0.3f, 0.3f) : FLinearColor::White, W - TW - 30.f * S, H - 90.f * S, Font, 2.6f * S);
		GetTextSize(Name, TW, TH, Font, 1.3f * S);
		DrawText(Name, Wpn.bForged ? Ice : FLinearColor(0.8f, 0.8f, 0.8f), W - TW - 30.f * S, H - 122.f * S, Font, 1.3f * S);
	}

	// Boss bar.
	if (const ARimeEnemy* Boss = GM->Boss.Get())
	{
		const float BW = W * 0.5f, BX = W * 0.25f, BY = 60.f * S, BH = 18.f * S;
		Centered(Boss->GetStats().Name, Gold, BY - 34.f * S, 1.6f * S);
		DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.6f), BX - 2.f, BY - 2.f, BW + 4.f, BH + 4.f);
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
		Centered(TEXT("WASD move   Shift sprint   Space jump   LMB fire   R reload   Q swap   E buy"), FLinearColor::White, H * 0.8f, 1.3f * S);
	}

	// Interact prompt.
	if (const ARimeInteractable* Focus = P->GetFocus())
	{
		Centered(Focus->GetPrompt(P), FLinearColor::White, H * 0.62f, 1.6f * S);
	}
}
