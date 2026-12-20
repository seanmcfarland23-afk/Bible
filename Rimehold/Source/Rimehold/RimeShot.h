#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RimeShot.generated.h"

class ARimeGameMode;
class ARimePlayer;
class UStaticMesh;
class UStaticMeshComponent;

enum class ERimeShotKind : uint8 { Arrow, Bolt, Fireball };

/** Everything the player launches: arrows (arc, stick in walls), bolts (pierce), fireballs (explode). */
UCLASS()
class ARimeShot : public AActor
{
	GENERATED_BODY()

public:
	ARimeShot();

	virtual void Tick(float DeltaSeconds) override;

	void Fire(ARimeGameMode* GM, ARimePlayer* InShooter, ERimeShotKind InKind, const FVector& Dir, float Speed, float InPower, bool bInForged);

private:
	UStaticMeshComponent* AddPiece(UStaticMesh* InMesh, const FVector& Loc, const FRotator& Rot, const FVector& Size, const FLinearColor& Color, bool bGlow);
	void Explode(const FVector& At);

	UPROPERTY() TObjectPtr<USceneComponent> Pivot;
	UPROPERTY() TObjectPtr<ARimeGameMode> Home;
	UPROPERTY() TObjectPtr<ARimePlayer> Shooter;
	UPROPERTY() TArray<TObjectPtr<AActor>> AlreadyHit;

	ERimeShotKind ShotKind = ERimeShotKind::Arrow;
	FVector Motion = FVector::ZeroVector;
	float Power = 0.f;
	float FlightTime = 0.f;
	float StuckTime = 0.f;
	float TrailAcc = 0.f;
	int32 PierceLeft = 0;
	bool bStuck = false;
	bool bForged = false;
};
