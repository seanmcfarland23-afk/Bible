#include "RimeFX.h"
#include "RimeGameMode.h"

#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"

ARimeFX::ARimeFX()
{
	PrimaryActorTick.bCanEverTick = true;
	Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));
	Body->SetMobility(EComponentMobility::Movable);
	Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Body->SetCastShadow(false);
	RootComponent = Body;
}

ARimeFX* ARimeFX::Emit(ARimeGameMode* GM, const FVector& Where, UStaticMesh* InMesh, const FLinearColor& Color,
	const FVector& Size0, const FVector& Size1, float InLifeTime, const FVector& InDrift, float InFall, bool bGlow)
{
	if (!GM || !GM->GetWorld() || GM->LiveFX > 260)
	{
		return nullptr;
	}
	FActorSpawnParameters SP;
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	ARimeFX* FX = GM->GetWorld()->SpawnActor<ARimeFX>(ARimeFX::StaticClass(), FTransform(Where), SP);
	if (!FX)
	{
		return nullptr;
	}
	FX->Home = GM;
	++GM->LiveFX;
	FX->Body->SetStaticMesh(InMesh ? InMesh : GM->CubeMesh.Get());
	if (bGlow)
	{
		GM->TintGlow(FX->Body, Color);
	}
	else
	{
		GM->Tint(FX->Body, Color);
	}
	FX->ScaleFrom = Size0 / 100.f;
	FX->ScaleTo = Size1 / 100.f;
	FX->LifeTime = FMath::Max(InLifeTime, 0.02f);
	FX->Drift = InDrift;
	FX->Fall = InFall;
	FX->SetActorScale3D(FX->ScaleFrom);
	return FX;
}

void ARimeFX::AddGlowLight(const FLinearColor& Color, float Intensity, float Radius)
{
	GlowLight = NewObject<UPointLightComponent>(this);
	GlowLight->SetMobility(EComponentMobility::Movable);
	GlowLight->SetupAttachment(Body);
	GlowLight->RegisterComponent();
	GlowLight->SetIntensityUnits(ELightUnits::Unitless);
	GlowLight->SetIntensity(Intensity);
	GlowLight->SetAttenuationRadius(Radius);
	GlowLight->SetLightColor(Color);
	GlowLight->SetCastShadows(false);
	GlowBase = Intensity;
}

void ARimeFX::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	AgeTime += DeltaSeconds;
	const float A = AgeTime / LifeTime;
	if (A >= 1.f)
	{
		Destroy();
		return;
	}
	Drift.Z -= Fall * DeltaSeconds;
	AddActorWorldOffset(Drift * DeltaSeconds);
	AddActorLocalRotation(SpinRate * DeltaSeconds);
	SetActorScale3D(FMath::Lerp(ScaleFrom, ScaleTo, A));
	if (GlowLight)
	{
		GlowLight->SetIntensity(GlowBase * (1.f - A));
	}
}

void ARimeFX::Destroyed()
{
	if (Home)
	{
		Home->LiveFX = FMath::Max(Home->LiveFX - 1, 0);
	}
	Super::Destroyed();
}
