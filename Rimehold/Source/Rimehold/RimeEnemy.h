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

/** Every hostile, bosses included. Look and behaviour are driven by ERimeEnemyKind. */
UCLASS()
class ARimeEnemy : public ACharacter
{
	GENERATED_BODY()

public:
	ARimeEnemy();

	virtual void Tick(float DeltaSeconds) override;

	void Configure(ARimeGameMode* InGameMode, ERimeEnemyKind InKind, float HealthMul, float SpeedMul);
	/** Returns true if this hit killed it. */
	bool ApplyHit(float Damage);

	const FRimeEnemyStats& GetStats() const { return RimeEnemyStats(Kind); }
	float GetHealthFraction() const { return MaxHealth > 0.f ? FMath::Clamp(Health / MaxHealth, 0.f, 1.f) : 0.f; }

private:
	enum class EBossState : uint8 { None, SlamWindup, Charging };

	UStaticMeshComponent* AddPart(UStaticMesh* PartMesh, const FVector& RelLoc, const FVector& Size, const FLinearColor& Color);
	void BuildBody();
	void MoveToward(const FVector& Goal);
	void FaceToward(const FVector& Point);
	void Shoot(const FVector& Dir, float Speed, float Damage);
	bool TickBoss(float DeltaSeconds, ARimePlayer* Player, float Dist);

	UPROPERTY() TObjectPtr<ARimeGameMode> GameMode;
	UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> PartMaterials;
	TArray<FLinearColor> PartColors;

	ERimeEnemyKind Kind = ERimeEnemyKind::Rimecrawler;
	float Health = 100.f;
	float MaxHealth = 100.f;
	float BaseSpeed = 300.f;
	float AttackTimer = 0.f;
	float FlashTimer = 0.f;
	float AvoidSign = 1.f;
	bool bInRange = false;
	bool bDead = false;

	EBossState BossState = EBossState::None;
	float AbilityTimer = 5.f;
	float StateTimer = 0.f;
	int32 AbilityCount = 0;
	bool bChargeHit = false;
	FVector ChargeDir = FVector::ForwardVector;
};
