#include "RimeInteractable.h"
#include "RimeGameMode.h"
#include "RimePlayer.h"

#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"

ARimeInteractable::ARimeInteractable()
{
	PrimaryActorTick.bCanEverTick = false;
	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	Mesh->SetMobility(EComponentMobility::Movable);
	Mesh->SetCollisionProfileName(TEXT("BlockAll"));
	RootComponent = Mesh;
}

void ARimeInteractable::Setup(ARimeGameMode* InGameMode, ERimeInteractKind InKind, int32 InCost, int32 InParam, const FVector& Size, const FLinearColor& Color)
{
	GameMode = InGameMode;
	Kind = InKind;
	Cost = InCost;
	Param = InParam;
	Mesh->SetStaticMesh(GameMode->CubeMesh);
	SetActorScale3D(Size / 100.f);
	if (Kind == ERimeInteractKind::Forge)
	{
		GameMode->TintGlow(Mesh, Color * 3.f);
	}
	else
	{
		GameMode->Tint(Mesh, Color);
	}
}

int32 ARimeInteractable::PriceFor(const ARimePlayer* Player) const
{
	// Re-buying a weapon you already hold is an ammo refill at half price.
	if (Kind == ERimeInteractKind::WallBuy && Player->HasWeapon(Param))
	{
		return Cost / 2;
	}
	return Cost;
}

FString ARimeInteractable::GetPrompt(const ARimePlayer* Player) const
{
	const int32 Price = PriceFor(Player);
	switch (Kind)
	{
	case ERimeInteractKind::WallBuy:
		if (!Player->HasWeapon(Param))
		{
			return FString::Printf(TEXT("[E] Take the %s  -  %d"), RimeWeapon(Param).Name, Price);
		}
		if (RimeWeapon(Param).AmmoMax > 0)
		{
			return FString::Printf(TEXT("[E] More %s  -  %d"), RimeWeapon(Param).AmmoName, Price);
		}
		return FString::Printf(TEXT("You already carry the %s"), RimeWeapon(Param).Name);
	case ERimeInteractKind::Gate:
		return FString::Printf(TEXT("[E] Break the ice seal  -  %d"), Price);
	case ERimeInteractKind::Forge:
		return Player->CanForgeCurrent()
			? FString::Printf(TEXT("[E] Rime Forge: temper your %s  -  %d"), RimeWeapon(Player->GetWeapon().Def).Name, Price)
			: FString(TEXT("Rime Forge: this weapon is already tempered"));
	case ERimeInteractKind::AmmoCache:
		return FString::Printf(TEXT("[E] Quiver cache: refill arrows and bolts  -  %d"), Price);
	}
	return FString();
}

void ARimeInteractable::Interact(ARimePlayer* Player)
{
	if (!Player || !GameMode)
	{
		return;
	}
	const int32 Price = PriceFor(Player);
	bool bDone = false;
	switch (Kind)
	{
	case ERimeInteractKind::WallBuy:
		if (Player->HasWeapon(Param))
		{
			if (RimeWeapon(Param).AmmoMax > 0 && Player->SpendPoints(Price))
			{
				Player->RefillWeapon(Param);
				bDone = true;
			}
		}
		else if (Player->SpendPoints(Price))
		{
			Player->GiveWeapon(Param);
			bDone = true;
		}
		break;
	case ERimeInteractKind::Gate:
		if (Player->SpendPoints(Price))
		{
			GameMode->PlaySfx(ERimeSfx::GateBreak, 1.f, 1.f);
			GameMode->Burst(GetActorLocation(), FLinearColor(0.7f, 0.92f, 1.f), 30, 800.f, 26.f, 0.9f, 1100.f, false);
			GameMode->Burst(GetActorLocation(), FLinearColor(3.f, 6.f, 9.f), 14, 500.f, 12.f, 0.6f);
			GameMode->OpenWing((ERimeZone)Param);
			GameMode->RemoveInteractable(this);
			Destroy();
			return;
		}
		break;
	case ERimeInteractKind::Forge:
		if (Player->CanForgeCurrent() && Player->SpendPoints(Price))
		{
			Player->ForgeCurrent();
			GameMode->PlaySfx(ERimeSfx::Forge, 1.f, 1.f);
			GameMode->Burst(GetActorLocation() + FVector(0, 0, 140.f), FLinearColor(3.f, 8.f, 10.f), 24, 600.f, 10.f, 0.9f, -200.f);
			return;
		}
		break;
	case ERimeInteractKind::AmmoCache:
		if (Player->Points >= Price && Player->RefillAll())
		{
			Player->SpendPoints(Price);
			bDone = true;
		}
		break;
	}
	GameMode->PlaySfx(bDone ? ERimeSfx::Buy : ERimeSfx::Deny, 0.9f, 1.f);
}
