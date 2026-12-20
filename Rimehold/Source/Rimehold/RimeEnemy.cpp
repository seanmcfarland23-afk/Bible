#include "RimeEnemy.h"
#include "RimeGameMode.h"
#include "RimePlayer.h"
#include "RimeProjectile.h"

#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"

namespace
{
	const float SlamRadius = 650.f;
}

ARimeEnemy::ARimeEnemy()
{
	PrimaryActorTick.bCanEverTick = true;
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;
	bUseControllerRotationYaw = false;

	// Hitscan uses the Visibility channel, which pawn capsules ignore by default.
	GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Visibility, ECR_Block);
	GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Camera, ECR_Ignore);

	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->bOrientRotationToMovement = true;
	Move->RotationRate = FRotator(0.f, 540.f, 0.f);
	Move->MaxAcceleration = 3000.f;
}

void ARimeEnemy::Configure(ARimeGameMode* InGameMode, ERimeEnemyKind InKind, float HealthMul, float SpeedMul)
{
	GameMode = InGameMode;
	Kind = InKind;
	const FRimeEnemyStats& S = GetStats();

	MaxHealth = Health = S.Health * HealthMul;
	BaseSpeed = S.Speed * SpeedMul;
	GetCapsuleComponent()->SetCapsuleSize(S.Radius, S.HalfHeight);
	GetCharacterMovement()->MaxWalkSpeed = BaseSpeed;
	AvoidSign = FMath::RandBool() ? 1.f : -1.f;
	AttackTimer = S.bRanged ? FMath::FRandRange(0.5f, S.AttackInterval) : 0.f;

	if (!GetController())
	{
		SpawnDefaultController();
	}
	BuildBody();
}

UStaticMeshComponent* ARimeEnemy::AddPart(UStaticMesh* PartMesh, const FVector& RelLoc, const FVector& Size, const FLinearColor& Color)
{
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this);
	C->SetMobility(EComponentMobility::Movable);
	C->SetStaticMesh(PartMesh);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C->SetupAttachment(GetCapsuleComponent());
	C->SetRelativeLocation(RelLoc);
	C->SetRelativeScale3D(Size / 100.f);
	C->RegisterComponent();
	if (UMaterialInstanceDynamic* M = GameMode->Tint(C, Color))
	{
		PartMaterials.Add(M);
		PartColors.Add(Color);
	}
	return C;
}

void ARimeEnemy::BuildBody()
{
	if (!GameMode)
	{
		return;
	}
	const FRimeEnemyStats& S = GetStats();
	const float R = S.Radius, HH = S.HalfHeight;
	UStaticMesh* Cube = GameMode->CubeMesh;
	UStaticMesh* Ball = GameMode->SphereMesh;
	UStaticMesh* Cone = GameMode->ConeMesh;
	UStaticMesh* Cyl = GameMode->CylinderMesh;
	const FLinearColor C = S.Color;
	const FLinearColor Dark = C * 0.35f;
	const FLinearColor Glow = C * 4.f;
	float LightRadius = 0.f;

	switch (Kind)
	{
	case ERimeEnemyKind::Rimecrawler:
		AddPart(Cube, FVector(0, 0, -HH * 0.15f), FVector(R * 1.2f, R * 1.7f, HH * 1.5f), C);
		AddPart(Ball, FVector(R * 0.5f, 0, HH * 0.72f), FVector(R * 1.3f), Dark);
		AddPart(Cube, FVector(R * 0.9f, R * 0.9f, HH * 0.1f), FVector(R * 1.6f, 12.f, 12.f), Dark);
		AddPart(Cube, FVector(R * 0.9f, -R * 0.9f, HH * 0.1f), FVector(R * 1.6f, 12.f, 12.f), Dark);
		break;
	case ERimeEnemyKind::CinderImp:
		AddPart(Cone, FVector(0, 0, -HH * 0.1f), FVector(R * 1.8f, R * 1.8f, HH * 1.7f), C);
		AddPart(Ball, FVector(0, 0, HH * 0.75f), FVector(R * 1.1f), Glow);
		break;
	case ERimeEnemyKind::GlassHound:
		AddPart(Cube, FVector(0, 0, 0), FVector(R * 3.0f, R * 1.1f, HH * 1.1f), C);
		AddPart(Cone, FVector(R * 1.8f, 0, HH * 0.4f), FVector(R * 0.9f, R * 0.9f, R * 1.4f), Glow)->SetRelativeRotation(FRotator(-90.f, 0.f, 0.f));
		break;
	case ERimeEnemyKind::VaultBrute:
		AddPart(Cube, FVector(0, 0, -HH * 0.1f), FVector(R * 1.6f, R * 2.2f, HH * 1.6f), C);
		AddPart(Cube, FVector(R * 0.2f, 0, HH * 0.8f), FVector(R * 0.8f, R * 0.8f, R * 0.7f), Dark);
		AddPart(Cube, FVector(R * 0.4f, R * 1.4f, -HH * 0.1f), FVector(R * 0.7f, R * 0.7f, HH * 1.3f), Dark);
		AddPart(Cube, FVector(R * 0.4f, -R * 1.4f, -HH * 0.1f), FVector(R * 0.7f, R * 0.7f, HH * 1.3f), Dark);
		break;
	case ERimeEnemyKind::Hexlamp:
		AddPart(Cyl, FVector(0, 0, -HH * 0.3f), FVector(14.f, 14.f, HH * 1.4f), Dark);
		AddPart(Ball, FVector(0, 0, HH * 0.6f), FVector(R * 1.7f), Glow);
		LightRadius = 500.f;
		break;
	case ERimeEnemyKind::ThawWarden:
		AddPart(Cube, FVector(0, 0, -HH * 0.1f), FVector(R * 1.5f, R * 2.0f, HH * 1.5f), C);
		AddPart(Cone, FVector(0, 0, HH * 0.85f), FVector(R * 1.2f, R * 1.2f, HH * 0.5f), Glow);
		AddPart(Cube, FVector(R * 0.3f, R * 1.35f, -HH * 0.2f), FVector(R * 0.7f, R * 0.6f, HH * 1.4f), Dark);
		AddPart(Cube, FVector(R * 0.3f, -R * 1.35f, -HH * 0.2f), FVector(R * 0.7f, R * 0.6f, HH * 1.4f), Dark);
		LightRadius = 1400.f;
		break;
	case ERimeEnemyKind::MotherCinder:
		AddPart(Cone, FVector(0, 0, -HH * 0.2f), FVector(R * 2.4f, R * 2.4f, HH * 1.6f), Dark);
		AddPart(Ball, FVector(0, 0, HH * 0.45f), FVector(R * 1.6f), Glow);
		AddPart(Ball, FVector(R * 0.9f, R * 0.9f, HH * 0.1f), FVector(R * 0.6f), C);
		AddPart(Ball, FVector(R * 0.9f, -R * 0.9f, HH * 0.1f), FVector(R * 0.6f), C);
		LightRadius = 1400.f;
		break;
	case ERimeEnemyKind::Gravemarshal:
		AddPart(Cube, FVector(0, 0, -HH * 0.1f), FVector(R * 1.3f, R * 1.8f, HH * 1.6f), Dark);
		AddPart(Cube, FVector(R * 0.2f, 0, HH * 0.8f), FVector(R * 0.7f, R * 0.7f, R * 0.7f), C);
		AddPart(Cube, FVector(R * 1.1f, 0, 0), FVector(20.f, R * 2.6f, HH * 1.2f), Glow);   // tower shield
		LightRadius = 1400.f;
		break;
	}

	if (LightRadius > 0.f)
	{
		UPointLightComponent* L = NewObject<UPointLightComponent>(this);
		L->SetMobility(EComponentMobility::Movable);
		L->SetupAttachment(GetCapsuleComponent());
		L->SetRelativeLocation(FVector(0, 0, HH * 0.6f));
		L->RegisterComponent();
		L->SetIntensityUnits(ELightUnits::Unitless);
		L->SetIntensity(S.bBoss ? 12000.f : 3000.f);
		L->SetAttenuationRadius(LightRadius);
		L->SetLightColor(C);
		L->SetCastShadows(false);
	}
}

bool ARimeEnemy::ApplyHit(float Damage)
{
	if (bDead)
	{
		return false;
	}
	Health -= Damage;
	FlashTimer = 0.08f;
	for (UMaterialInstanceDynamic* M : PartMaterials)
	{
		if (M) M->SetVectorParameterValue(TEXT("Color"), FLinearColor(6.f, 6.f, 6.f));
	}
	if (Health <= 0.f)
	{
		bDead = true;
		if (GameMode)
		{
			GameMode->OnEnemyKilled(this);
		}
		Destroy();
		return true;
	}
	return false;
}

void ARimeEnemy::FaceToward(const FVector& Point)
{
	FVector D = Point - GetActorLocation();
	D.Z = 0.f;
	if (!D.IsNearlyZero())
	{
		SetActorRotation(D.Rotation());
	}
}

void ARimeEnemy::MoveToward(const FVector& Goal)
{
	const FVector Me = GetActorLocation();
	FVector Dir = (Goal - Me).GetSafeNormal2D();
	if (Dir.IsNearlyZero())
	{
		return;
	}
	// Cheap local avoidance: if static geometry is dead ahead, slide along it.
	FHitResult Hit;
	FCollisionQueryParams Q(SCENE_QUERY_STAT(RimeSteer), false, this);
	const FVector End = Me + Dir * (GetStats().Radius + 130.f);
	if (GetWorld()->LineTraceSingleByObjectType(Hit, Me, End, FCollisionObjectQueryParams(ECC_WorldStatic), Q))
	{
		FVector Tangent = FVector::CrossProduct(Hit.ImpactNormal, FVector::UpVector).GetSafeNormal2D();
		const float Along = FVector::DotProduct(Tangent, Dir);
		if (FMath::Abs(Along) < 0.2f)
		{
			Tangent *= AvoidSign;       // head-on: keep going round the same way
		}
		else if (Along < 0.f)
		{
			Tangent *= -1.f;
		}
		Dir = (Tangent * 0.85f + Dir * 0.15f).GetSafeNormal2D();
	}
	AddMovementInput(Dir, 1.f);
}

void ARimeEnemy::Shoot(const FVector& Dir, float Speed, float Damage)
{
	const FVector From = GetActorLocation() + FVector(0, 0, GetStats().HalfHeight * 0.4f) + Dir * (GetStats().Radius + 30.f);
	FActorSpawnParameters SP;
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ARimeProjectile* P = GetWorld()->SpawnActor<ARimeProjectile>(ARimeProjectile::StaticClass(), FTransform(From), SP))
	{
		P->Launch(GameMode, Dir, Speed, Damage, GetStats().Color * 5.f);
	}
}

bool ARimeEnemy::TickBoss(float DeltaSeconds, ARimePlayer* Player, float Dist)
{
	const FVector Me = GetActorLocation();
	const FVector Them = Player->GetActorLocation();

	if (BossState == EBossState::SlamWindup)
	{
		StateTimer -= DeltaSeconds;
		if (StateTimer <= 0.f)
		{
			BossState = EBossState::None;
			// The shockwave rolls along the floor: jumping clears it.
			if (FVector::Dist2D(Me, Them) < SlamRadius && !Player->GetCharacterMovement()->IsFalling())
			{
				Player->ReceiveDamage(45.f);
			}
		}
		return true;
	}
	if (BossState == EBossState::Charging)
	{
		StateTimer -= DeltaSeconds;
		AddMovementInput(ChargeDir, 1.f);
		if (!bChargeHit && Dist < GetStats().AttackRange)
		{
			bChargeHit = true;
			Player->ReceiveDamage(40.f);
		}
		if (StateTimer <= 0.f)
		{
			BossState = EBossState::None;
			GetCharacterMovement()->MaxWalkSpeed = BaseSpeed;
		}
		return true;
	}

	AbilityTimer -= DeltaSeconds;
	if (AbilityTimer > 0.f || GameMode->ZoneOf(Me) != GameMode->ZoneOf(Them))
	{
		return false;
	}

	switch (Kind)
	{
	case ERimeEnemyKind::ThawWarden:
		if (Dist < 900.f)
		{
			BossState = EBossState::SlamWindup;
			StateTimer = 1.2f;
			AbilityTimer = 6.f;
			// Telegraph ring on the floor.
			if (AStaticMeshActor* Ring = GameMode->AddBlock(FVector(Me.X, Me.Y, 4.f), FVector(SlamRadius * 2.f, SlamRadius * 2.f, 4.f), FLinearColor(3.f, 6.f, 9.f), false, GameMode->CylinderMesh))
			{
				Ring->SetLifeSpan(1.2f);
			}
			return true;
		}
		break;
	case ERimeEnemyKind::MotherCinder:
	{
		const FVector Aim = (Them - Me).GetSafeNormal2D();
		for (int32 i = -2; i <= 2; ++i)
		{
			Shoot(Aim.RotateAngleAxis(i * 13.f, FVector::UpVector), 1100.f, 18.f);
		}
		if (++AbilityCount % 2 == 0)
		{
			for (int32 i = 0; i < 3; ++i)
			{
				const FVector Off = FVector(220.f, 0, 0).RotateAngleAxis(i * 120.f, FVector::UpVector);
				GameMode->SpawnEnemy(ERimeEnemyKind::CinderImp, Me + Off);
			}
		}
		AbilityTimer = 4.5f;
		break;
	}
	case ERimeEnemyKind::Gravemarshal:
		if (Dist > 500.f)
		{
			BossState = EBossState::Charging;
			StateTimer = 2.2f;
			AbilityTimer = 7.f;
			bChargeHit = false;
			ChargeDir = (Them - Me).GetSafeNormal2D();   // direction is locked: sidestep it
			GetCharacterMovement()->MaxWalkSpeed = BaseSpeed * 3.2f;
			return true;
		}
		break;
	default:
		break;
	}
	return false;
}

void ARimeEnemy::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (bDead)
	{
		return;
	}
	if (FlashTimer > 0.f)
	{
		FlashTimer -= DeltaSeconds;
		if (FlashTimer <= 0.f)
		{
			for (int32 i = 0; i < PartMaterials.Num(); ++i)
			{
				if (PartMaterials[i]) PartMaterials[i]->SetVectorParameterValue(TEXT("Color"), PartColors[i]);
			}
		}
	}

	ARimePlayer* Player = Cast<ARimePlayer>(UGameplayStatics::GetPlayerPawn(this, 0));
	if (!Player || Player->IsDead() || !GameMode)
	{
		return;
	}
	const FRimeEnemyStats& S = GetStats();
	const FVector Me = GetActorLocation();
	const FVector Them = Player->GetActorLocation();
	const float Dist = FVector::Dist2D(Me, Them);
	AttackTimer -= DeltaSeconds;

	if (S.bBoss && TickBoss(DeltaSeconds, Player, Dist))
	{
		return;
	}

	if (S.bRanged)
	{
		if (Dist < S.AttackRange && GameMode->ZoneOf(Me) == GameMode->ZoneOf(Them))
		{
			FaceToward(Them);
			if (AttackTimer <= 0.f)
			{
				Shoot((Them - Me).GetSafeNormal(), 1300.f, S.Damage);
				AttackTimer = S.AttackInterval;
			}
			if (Dist > S.AttackRange * 0.55f)
			{
				MoveToward(Them);
			}
			return;
		}
	}
	else if (Dist < S.AttackRange)
	{
		if (!bInRange)
		{
			bInRange = true;
			AttackTimer = FMath::Max(AttackTimer, 0.35f);   // wind-up before the first swing
		}
		FaceToward(Them);
		if (AttackTimer <= 0.f)
		{
			Player->ReceiveDamage(S.Damage);
			AttackTimer = S.AttackInterval;
		}
		return;
	}

	bInRange = false;
	MoveToward(GameMode->GetMoveGoal(Me, Them));
}
