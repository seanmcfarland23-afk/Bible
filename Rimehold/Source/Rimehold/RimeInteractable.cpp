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
	GameMode->Tint(Mesh, Kind == ERimeInteractKind::Forge ? Color * 3.f : Color);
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
		return Player->HasWeapon(Param)
			? FString::Printf(TEXT("[E] %s ammo  -  %d"), RimeWeapon(Param).Name, Price)
			: FString::Printf(TEXT("[E] Take the %s  -  %d"), RimeWeapon(Param).Name, Price);
	case ERimeInteractKind::Gate:
		return FString::Printf(TEXT("[E] Break the ice seal  -  %d"), Price);
	case ERimeInteractKind::Forge:
		return Player->CanForgeCurrent()
			? FString::Printf(TEXT("[E] Rime Forge: temper your %s  -  %d"), RimeWeapon(Player->GetWeapon().Def).Name, Price)
			: FString(TEXT("Rime Forge: this weapon is already tempered"));
	case ERimeInteractKind::AmmoCache:
		return FString::Printf(TEXT("[E] Ammo cache: refill held weapon  -  %d"), Price);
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
	switch (Kind)
	{
	case ERimeInteractKind::WallBuy:
		if (Player->SpendPoints(Price))
		{
			if (Player->HasWeapon(Param)) Player->RefillWeapon(Param);
			else Player->GiveWeapon(Param);
		}
		break;
	case ERimeInteractKind::Gate:
		if (Player->SpendPoints(Price))
		{
			GameMode->OpenWing((ERimeZone)Param);
			GameMode->RemoveInteractable(this);
			Destroy();
		}
		break;
	case ERimeInteractKind::Forge:
		if (Player->CanForgeCurrent() && Player->SpendPoints(Price))
		{
			Player->ForgeCurrent();
		}
		break;
	case ERimeInteractKind::AmmoCache:
		if (Player->SpendPoints(Price))
		{
			Player->RefillCurrent();
		}
		break;
	}
}
