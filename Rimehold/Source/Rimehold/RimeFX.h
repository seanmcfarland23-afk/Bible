#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RimeFX.generated.h"

class ARimeGameMode;
class UStaticMesh;
class UStaticMeshComponent;
class UPointLightComponent;

/** One short-lived particle: a primitive that drifts, spins and scales, then removes itself. */
UCLASS()
class ARimeFX : public AActor
{
	GENERATED_BODY()

public:
	ARimeFX();

	virtual void Tick(float DeltaSeconds) override;
	virtual void Destroyed() override;

	static ARimeFX* Emit(ARimeGameMode* GM, const FVector& Where, UStaticMesh* InMesh, const FLinearColor& Color,
		const FVector& Size0, const FVector& Size1, float InLifeTime,
		const FVector& InDrift = FVector::ZeroVector, float InFall = 0.f, bool bGlow = true);

	void AddGlowLight(const FLinearColor& Color, float Intensity, float Radius);

	FRotator SpinRate = FRotator::ZeroRotator;

private:
	UPROPERTY() TObjectPtr<UStaticMeshComponent> Body;
	UPROPERTY() TObjectPtr<UPointLightComponent> GlowLight;
	UPROPERTY() TObjectPtr<ARimeGameMode> Home;

	FVector Drift = FVector::ZeroVector;
	FVector ScaleFrom = FVector::OneVector;
	FVector ScaleTo = FVector::ZeroVector;
	float Fall = 0.f;
	float LifeTime = 1.f;
	float AgeTime = 0.f;
	float GlowBase = 0.f;
};
