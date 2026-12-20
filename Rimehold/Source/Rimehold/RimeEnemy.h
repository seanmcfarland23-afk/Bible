#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "RimeTypes.h"
#include "RimeEnemy.generated.h"

class ARimeGameMode;
class ARimePlayer;
class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;

/**
 * Every hostile, bosses included. The body is a small jointed rig of primitives animated in code
 * (walk cycle, attack wind-up, stagger, rise, death). To swap in real art later, replace
 * BuildBody() with a skeletal mesh and drive it from the same state values.
 */
UCLASS()
class ARimeEnemy : public ACharacter
{
	GENERATED_BODY()

public:
	ARimeEnemy();

	virtual void Tick(float DeltaSeconds) override;

	void Configure(ARimeGameMode* InGameMode, ERimeEnemyKind InKind, float HealthMul, float SpeedMul);
	/** Returns true if this hit killed it. */
	bool ApplyHit(float Damage, const FVector& PushDir = FVector::ZeroVector);
	void Stagger(float Seconds);

	bool IsAlive() const { return !bDead; }
	const FRimeEnemyStats& GetStats() const { return RimeEnemyStats(Kind); }
	float GetHealthFraction() const { return MaxHealth > 0.f ? FMath::Clamp(Health / MaxHealth, 0.f, 1.f) : 0.f; }

private:
	enum class EState : uint8 { Rising, Normal, Windup, Staggered, SlamWindup, Charging, Dying };

	struct FLimb
	{
		USceneComponent* Joint = nullptr;
		FRotator Rest = FRotator::ZeroRotator;
		float Swing = 0.f;      // walk-cycle pitch amplitude, degrees
		float Offset = 0.f;     // walk-cycle phase offset, radians
		float Raise = 0.f;      // extra pitch at full attack wind-up, degrees
	};

	struct FHumanoid
	{
		float LegLen, LegThick, HipY;
		FVector Torso;
		float TorsoZ, TorsoLean;
		float ShoulderY, ShoulderZ, ArmLen, ArmThick;
		float HeadSize, HeadZ;
	};

	USceneComponent* MakeNode(USceneComponent* Parent, const FVector& Loc, const FRotator& Rot = FRotator::ZeroRotator);
	UStaticMeshComponent* Piece(USceneComponent* Parent, UStaticMesh* InMesh, const FVector& Loc, const FVector& Size, const FLinearColor& Color, const FRotator& Rot = FRotator::ZeroRotator, bool bGlow = false);
	USceneComponent* AddLimb(USceneComponent* Parent, const FVector& At, float Len, float Thick, const FLinearColor& Color, float Swing, float Offset, float Raise, const FRotator& Rest = FRotator::ZeroRotator);
	void BuildHumanoid(const FHumanoid& H, const FLinearColor& Main, const FLinearColor& Dark, const FLinearColor& Eye);
	void BuildBody();
	void AnimateRig(float DeltaSeconds);

	void MoveToward(const FVector& Goal);
	void FaceToward(const FVector& Point);
	void Shoot(const FVector& Dir, float Speed, float Damage);
	bool TickBoss(float DeltaSeconds, ARimePlayer* Player, float Dist);

	UPROPERTY() TObjectPtr<ARimeGameMode> GameMode;
	UPROPERTY() TObjectPtr<USceneComponent> Rig;
	UPROPERTY() TObjectPtr<USceneComponent> HeadNode;
	UPROPERTY() TObjectPtr<USceneComponent> OrbitNode;
	UPROPERTY() TObjectPtr<USceneComponent> ArmL;
	UPROPERTY() TObjectPtr<USceneComponent> ArmR;
	UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> PartMaterials;
	TArray<FLinearColor> PartColors;
	TArray<FLimb> Limbs;

	ERimeEnemyKind Kind = ERimeEnemyKind::Rimecrawler;
	EState State = EState::Rising;
	float Health = 100.f;
	float MaxHealth = 100.f;
	float BaseSpeed = 300.f;
	float AttackTimer = 0.f;
	float StateTimer = 0.f;
	float FlashTimer = 0.f;
	float AvoidSign = 1.f;
	float AgeTime = 0.f;
	float WalkPhase = 0.f;
	float AttackPose = 0.f;
	float VisualScale = 1.f;
	float BobHeight = 4.f;
	bool bHover = false;
	bool bDead = false;

	float AbilityTimer = 5.f;
	int32 AbilityCount = 0;
	bool bChargeHit = false;
	FVector ChargeDir = FVector::ForwardVector;
};
