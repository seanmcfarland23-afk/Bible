#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RimeProjectile.generated.h"

class ARimeGameMode;
class USphereComponent;
class UStaticMeshComponent;
class UProjectileMovementComponent;

/** Slow, dodgeable enemy bolt. */
UCLASS()
class ARimeProjectile : public AActor
{
	GENERATED_BODY()

public:
	ARimeProjectile();

	void Launch(ARimeGameMode* GameMode, const FVector& Dir, float Speed, float InDamage, const FLinearColor& Color);

private:
	UFUNCTION()
	void OnOverlap(UPrimitiveComponent* OverlappedComp, AActor* OtherActor, UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep, const FHitResult& SweepResult);

	UFUNCTION()
	void OnStop(const FHitResult& ImpactResult);

	UPROPERTY() TObjectPtr<USphereComponent> Sphere;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> Mesh;
	UPROPERTY() TObjectPtr<UProjectileMovementComponent> Movement;

	float Damage = 10.f;
};
