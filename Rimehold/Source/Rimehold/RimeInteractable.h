#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RimeTypes.h"
#include "RimeInteractable.generated.h"

class ARimeGameMode;
class ARimePlayer;
class UStaticMeshComponent;

/** Anything you walk up to and press E on: wall-buys, gates, the Rime Forge, ammo caches. */
UCLASS()
class ARimeInteractable : public AActor
{
	GENERATED_BODY()

public:
	ARimeInteractable();

	void Setup(ARimeGameMode* InGameMode, ERimeInteractKind InKind, int32 InCost, int32 InParam, const FVector& Size, const FLinearColor& Color);
	FString GetPrompt(const ARimePlayer* Player) const;
	void Interact(ARimePlayer* Player);

private:
	int32 PriceFor(const ARimePlayer* Player) const;

	UPROPERTY() TObjectPtr<UStaticMeshComponent> Mesh;
	UPROPERTY() TObjectPtr<ARimeGameMode> GameMode;

	ERimeInteractKind Kind = ERimeInteractKind::WallBuy;
	int32 Cost = 0;
	int32 Param = 0;   // weapon index for wall-buys, ERimeZone for gates
};
