#include "RimeShot.h"
#include "RimeEnemy.h"
#include "RimeFX.h"
#include "RimeGameMode.h"
#include "RimePlayer.h"

#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"

ARimeShot::ARimeShot()
{
	PrimaryActorTick.bCanEverTick = true;
	Pivot = CreateDefaultSubobject<USceneComponent>(TEXT("Pivot"));
	RootComponent = Pivot;
}

UStaticMeshComponent* ARimeShot::AddPiece(UStaticMesh* InMesh, const FVector& Loc, const FRotator& Rot, const FVector& Size, const FLinearColor& Color, bool bGlow)
{
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this);
	C->SetMobility(EComponentMobility::Movable);
	C->SetStaticMesh(InMesh);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C->SetCastShadow(false);
	C->SetupAttachment(Pivot);
	C->SetRelativeLocationAndRotation(Loc, Rot);
	C->SetRelativeScale3D(Size / 100.f);
	C->RegisterComponent();
	if (bGlow)
	{
		Home->TintGlow(C, Color);
	}
	else
	{
		Home->Tint(C, Color);
	}
	return C;
}

void ARimeShot::Fire(ARimeGameMode* GM, ARimePlayer* InShooter, ERimeShotKind InKind, const FVector& Dir, float Speed, float InPower, bool bInForged)
{
	Home = GM;
	Shooter = InShooter;
	ShotKind = InKind;
	Power = InPower;
	bForged = bInForged;
	Motion = Dir.GetSafeNormal() * Speed;
	SetActorRotation(Motion.Rotation());
	if (!Home)
	{
		return;
	}

	// Pieces are laid out along local +X (the direction of flight).
	const FRotator AlongX(90.f, 0.f, 0.f);      // turns a Z-axis cylinder to lie along X
	const FRotator TipX(-90.f, 0.f, 0.f);       // points a cone's apex down +X
	const FLinearColor Wood(0.55f, 0.36f, 0.18f);
	const FLinearColor Steel(0.80f, 0.85f, 0.95f);
	const FLinearColor Charm = bForged ? FLinearColor(1.f, 3.f, 6.f) : FLinearColor(0.9f, 0.15f, 0.15f);

	switch (ShotKind)
	{
	case ERimeShotKind::Arrow:
		AddPiece(Home->CylinderMesh, FVector(0, 0, 0), AlongX, FVector(1.6f, 1.6f, 70.f), Wood, false);
		AddPiece(Home->ConeMesh, FVector(39.f, 0, 0), TipX, FVector(4.f, 4.f, 9.f), Steel, false);
		AddPiece(Home->CubeMesh, FVector(-30.f, 0, 0), FRotator::ZeroRotator, FVector(11.f, 0.6f, 7.f), Charm, bForged);
		AddPiece(Home->CubeMesh, FVector(-30.f, 0, 0), FRotator::ZeroRotator, FVector(11.f, 7.f, 0.6f), Charm, bForged);
		break;
	case ERimeShotKind::Bolt:
		PierceLeft = bForged ? 5 : 3;
		AddPiece(Home->CylinderMesh, FVector(0, 0, 0), AlongX, FVector(2.6f, 2.6f, 40.f), FLinearColor(0.25f, 0.2f, 0.18f), false);
		AddPiece(Home->ConeMesh, FVector(25.f, 0, 0), TipX, FVector(6.f, 6.f, 11.f), bForged ? FLinearColor(2.f, 4.f, 8.f) : Steel, bForged);
		AddPiece(Home->CubeMesh, FVector(-16.f, 0, 0), FRotator::ZeroRotator, FVector(8.f, 0.8f, 6.f), FLinearColor(0.95f, 0.75f, 0.2f), false);
		break;
	case ERimeShotKind::Fireball:
		AddPiece(Home->SphereMesh, FVector::ZeroVector, FRotator::ZeroRotator, FVector(34.f), FLinearColor(8.f, 2.2f, 0.3f), true);
		AddPiece(Home->SphereMesh, FVector(6.f, 0, 0), FRotator::ZeroRotator, FVector(20.f), FLinearColor(10.f, 8.f, 2.f), true);
		AddPiece(Home->ConeMesh, FVector(-26.f, 0, 0), FRotator(90.f, 0.f, 0.f), FVector(26.f, 26.f, 40.f), FLinearColor(6.f, 1.f, 0.1f), true);
		break;
	}
}

void ARimeShot::Explode(const FVector& At)
{
	const float Radius = bForged ? 360.f : 270.f;
	for (TActorIterator<ARimeEnemy> It(GetWorld()); It; ++It)
	{
		ARimeEnemy* Enemy = *It;
		if (!Enemy->IsAlive())
		{
			continue;
		}
		const float Dist = FVector::Dist(Enemy->GetActorLocation(), At) - Enemy->GetStats().Radius;
		if (Dist > Radius)
		{
			continue;
		}
		const float Falloff = 1.f - 0.6f * FMath::Clamp(Dist / Radius, 0.f, 1.f);
		Enemy->ApplyHit(Power * Falloff, (Enemy->GetActorLocation() - At).GetSafeNormal2D());
		if (Shooter)
		{
			Shooter->OnDealtHit();
		}
	}
	if (Home)
	{
		Home->PlaySfxAt(ERimeSfx::Explosion, At, 1.f, FMath::FRandRange(0.9f, 1.1f));
		if (ARimeFX* Flash = ARimeFX::Emit(Home, At, Home->SphereMesh, FLinearColor(10.f, 4.f, 0.6f), FVector(60.f), FVector(Radius * 1.8f), 0.22f))
		{
			Flash->AddGlowLight(FLinearColor(1.f, 0.5f, 0.15f), 60000.f, Radius * 4.f);
		}
		ARimeFX::Emit(Home, At, Home->SphereMesh, FLinearColor(12.f, 10.f, 3.f), FVector(30.f), FVector(Radius * 1.1f), 0.16f);
		ARimeFX::Emit(Home, At, Home->SphereMesh, FLinearColor(0.12f, 0.1f, 0.1f), FVector(Radius * 0.9f), FVector(Radius * 1.5f, Radius * 1.5f, 10.f), 0.7f, FVector(0, 0, 160.f), 0.f, false);
		Home->Burst(At, FLinearColor(9.f, 3.f, 0.4f), 16, 700.f, 16.f, 0.7f);
	}
}

void ARimeShot::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (bStuck)
	{
		StuckTime -= DeltaSeconds;
		if (StuckTime <= 0.f)
		{
			Destroy();
		}
		return;
	}
	FlightTime += DeltaSeconds;
	if (FlightTime > 6.f || !Home)
	{
		Destroy();
		return;
	}

	const float Drop = ShotKind == ERimeShotKind::Arrow ? 620.f : (ShotKind == ERimeShotKind::Bolt ? 220.f : 0.f);
	Motion.Z -= Drop * DeltaSeconds;
	const FVector From = GetActorLocation();
	const FVector To = From + Motion * DeltaSeconds;
	const FVector FlightDir = Motion.GetSafeNormal();

	FCollisionQueryParams Q(SCENE_QUERY_STAT(RimeShotMove), false, this);
	if (Shooter)
	{
		Q.AddIgnoredActor(Shooter);
	}
	for (AActor* Seen : AlreadyHit)
	{
		if (Seen)
		{
			Q.AddIgnoredActor(Seen);
		}
	}

	FHitResult Hit;
	if (GetWorld()->LineTraceSingleByChannel(Hit, From, To, ECC_Visibility, Q))
	{
		if (ShotKind == ERimeShotKind::Fireball)
		{
			Explode(Hit.ImpactPoint);
			Destroy();
			return;
		}
		if (ARimeEnemy* Enemy = Cast<ARimeEnemy>(Hit.GetActor()))
		{
			const bool bCrit = Hit.ImpactPoint.Z > Enemy->GetActorLocation().Z + Enemy->GetStats().HalfHeight * 0.5f;
			Enemy->ApplyHit(Power * (bCrit ? 1.5f : 1.f), FlightDir);
			if (Shooter)
			{
				Shooter->OnDealtHit();
			}
			Home->PlaySfxAt(ERimeSfx::ArrowHit, Hit.ImpactPoint, 0.9f, FMath::FRandRange(0.9f, 1.15f));
			Home->Burst(Hit.ImpactPoint, Enemy->GetStats().Color * 3.f, bCrit ? 9 : 5, 350.f, 9.f, 0.35f);
			if (PierceLeft > 0)
			{
				--PierceLeft;
				Power *= 0.8f;
				AlreadyHit.Add(Enemy);
			}
			else
			{
				Destroy();
				return;
			}
		}
		else
		{
			// Bury the head in whatever we hit and stay there for a few seconds.
			SetActorLocation(Hit.ImpactPoint - FlightDir * 14.f);
			bStuck = true;
			StuckTime = 5.f;
			Home->PlaySfxAt(ERimeSfx::ArrowHit, Hit.ImpactPoint, 0.5f, 1.3f);
			Home->Burst(Hit.ImpactPoint, FLinearColor(0.8f, 0.85f, 0.9f), 4, 200.f, 6.f, 0.3f, 500.f, false);
			return;
		}
	}

	SetActorLocationAndRotation(To, Motion.Rotation());

	if (ShotKind == ERimeShotKind::Fireball)
	{
		TrailAcc += DeltaSeconds;
		if (TrailAcc > 0.025f)
		{
			TrailAcc = 0.f;
			const FVector Jitter = FMath::VRand() * 10.f;
			ARimeFX::Emit(Home, To + Jitter, Home->SphereMesh, FLinearColor(8.f, FMath::FRandRange(1.5f, 4.f), 0.2f), FVector(24.f), FVector(2.f), 0.35f, FVector(0, 0, 60.f));
		}
	}
}
