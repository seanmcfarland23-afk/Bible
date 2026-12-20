#include "RimeEnemy.h"
#include "RimeFX.h"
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
	const float RiseTime = 0.6f;
	const float DeathTime = 0.7f;
}

ARimeEnemy::ARimeEnemy()
{
	PrimaryActorTick.bCanEverTick = true;
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;
	bUseControllerRotationYaw = false;

	// Player attacks trace the Visibility channel, which pawn capsules ignore by default.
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
	VisualScale = S.bBoss ? 1.f : FMath::FRandRange(0.9f, 1.14f);
	WalkPhase = FMath::FRandRange(0.f, 6.f);
	State = EState::Rising;
	StateTimer = RiseTime;

	if (!GetController())
	{
		SpawnDefaultController();
	}
	BuildBody();
	AnimateRig(0.f);

	if (GameMode)
	{
		const FVector Feet = GetActorLocation() - FVector(0, 0, S.HalfHeight);
		GameMode->Burst(Feet, FLinearColor(0.8f, 0.95f, 1.f), S.bBoss ? 18 : 7, S.bBoss ? 700.f : 380.f, S.bBoss ? 26.f : 12.f, 0.6f, 900.f, false);
		GameMode->PlaySfxAt(ERimeSfx::EnemySpawn, Feet, 0.6f, FMath::FRandRange(0.85f, 1.2f));
	}
}

// ---------------------------------------------------------------- rig construction

USceneComponent* ARimeEnemy::MakeNode(USceneComponent* Parent, const FVector& Loc, const FRotator& Rot)
{
	USceneComponent* N = NewObject<USceneComponent>(this);
	N->SetupAttachment(Parent);
	N->SetRelativeLocationAndRotation(Loc, Rot);
	N->RegisterComponent();
	return N;
}

UStaticMeshComponent* ARimeEnemy::Piece(USceneComponent* Parent, UStaticMesh* InMesh, const FVector& Loc, const FVector& Size, const FLinearColor& Color, const FRotator& Rot, bool bGlow)
{
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this);
	C->SetMobility(EComponentMobility::Movable);
	C->SetStaticMesh(InMesh);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C->SetupAttachment(Parent);
	C->SetRelativeLocationAndRotation(Loc, Rot);
	C->SetRelativeScale3D(Size / 100.f);
	C->RegisterComponent();
	UMaterialInstanceDynamic* M = bGlow ? GameMode->TintGlow(C, Color) : GameMode->Tint(C, Color);
	if (M)
	{
		PartMaterials.Add(M);
		PartColors.Add(Color);
	}
	return C;
}

USceneComponent* ARimeEnemy::AddLimb(USceneComponent* Parent, const FVector& At, float Len, float Thick, const FLinearColor& Color, float Swing, float Offset, float Raise, const FRotator& Rest)
{
	// A joint with a cylinder hanging below it; positive pitch swings the tip forward.
	USceneComponent* J = MakeNode(Parent, At, Rest);
	Piece(J, GameMode->CylinderMesh, FVector(0, 0, -Len * 0.5f), FVector(Thick, Thick, Len), Color);
	FLimb L;
	L.Joint = J;
	L.Rest = Rest;
	L.Swing = Swing;
	L.Offset = Offset;
	L.Raise = Raise;
	Limbs.Add(L);
	return J;
}

void ARimeEnemy::BuildHumanoid(const FHumanoid& H, const FLinearColor& Main, const FLinearColor& Dark, const FLinearColor& Eye)
{
	const float HH = GetStats().HalfHeight;
	UStaticMesh* Cube = GameMode->CubeMesh;
	UStaticMesh* Ball = GameMode->SphereMesh;
	const float HipZ = -HH + H.LegLen;

	for (int32 Side = -1; Side <= 1; Side += 2)
	{
		const float LegOffset = Side > 0 ? 0.f : UE_PI;
		USceneComponent* Leg = AddLimb(Rig, FVector(0, Side * H.HipY, HipZ), H.LegLen, H.LegThick, Dark, 32.f, LegOffset, 0.f);
		Piece(Leg, Cube, FVector(H.LegThick * 0.35f, 0, -H.LegLen + 4.f), FVector(H.LegThick * 1.7f, H.LegThick * 1.15f, 9.f), Dark);

		USceneComponent* Arm = AddLimb(Rig, FVector(H.Torso.X * 0.1f, Side * H.ShoulderY, H.ShoulderZ), H.ArmLen, H.ArmThick, Main, 28.f, UE_PI - LegOffset, 150.f);
		Piece(Arm, Ball, FVector(0, 0, -H.ArmLen), FVector(H.ArmThick * 1.5f), Dark);
		if (Side > 0)
		{
			ArmR = Arm;
		}
		else
		{
			ArmL = Arm;
		}
	}

	Piece(Rig, Cube, FVector(0, 0, H.TorsoZ), H.Torso, Main, FRotator(H.TorsoLean, 0.f, 0.f));
	HeadNode = MakeNode(Rig, FVector(H.Torso.X * 0.25f, 0, H.HeadZ));
	Piece(HeadNode, Ball, FVector::ZeroVector, FVector(H.HeadSize), Dark);
	for (int32 Side = -1; Side <= 1; Side += 2)
	{
		Piece(HeadNode, Ball, FVector(H.HeadSize * 0.42f, Side * H.HeadSize * 0.22f, H.HeadSize * 0.08f), FVector(H.HeadSize * 0.22f), Eye, FRotator::ZeroRotator, true);
	}
}

void ARimeEnemy::BuildBody()
{
	if (!GameMode)
	{
		return;
	}
	const FRimeEnemyStats& S = GetStats();
	const float HH = S.HalfHeight;
	UStaticMesh* Cube = GameMode->CubeMesh;
	UStaticMesh* Ball = GameMode->SphereMesh;
	UStaticMesh* Cone = GameMode->ConeMesh;
	UStaticMesh* Cyl = GameMode->CylinderMesh;

	// Per-creature colour jitter so a horde is not uniform.
	FLinearColor Main = S.Color;
	if (!S.bBoss)
	{
		Main.R = FMath::Clamp(Main.R * FMath::FRandRange(0.8f, 1.2f), 0.f, 1.f);
		Main.G = FMath::Clamp(Main.G * FMath::FRandRange(0.8f, 1.2f), 0.f, 1.f);
		Main.B = FMath::Clamp(Main.B * FMath::FRandRange(0.8f, 1.2f), 0.f, 1.f);
	}
	const FLinearColor Dark = Main * 0.4f;
	const FLinearColor Pale = FMath::Lerp(Main, FLinearColor::White, 0.6f);
	const FLinearColor Glow = S.Color * 6.f;
	const FLinearColor EyeCol(8.f, 6.f, 1.f);
	const int32 Variant = FMath::RandRange(0, 2);
	const FRotator Down(180.f, 0.f, 0.f);
	float LightRadius = 0.f;

	Rig = MakeNode(GetCapsuleComponent(), FVector::ZeroVector);

	switch (Kind)
	{
	case ERimeEnemyKind::Rimecrawler:
	{
		BuildHumanoid({ 62.f, 12.f, 13.f, FVector(30.f, 40.f, 56.f), 20.f, -14.f, 26.f, 40.f, 60.f, 10.f, 32.f, 60.f }, Main, Dark, EyeCol);
		Piece(HeadNode, Cube, FVector(9.f, 0, -11.f), FVector(22.f, 24.f, 8.f), Pale);   // jaw
		BobHeight = 5.f;
		if (Variant == 0)
		{
			Piece(HeadNode, Cone, FVector(0, 11.f, 18.f), FVector(8.f, 8.f, 24.f), Pale, FRotator(0, 0, 22.f));
			Piece(HeadNode, Cone, FVector(0, -11.f, 18.f), FVector(8.f, 8.f, 24.f), Pale, FRotator(0, 0, -22.f));
		}
		else if (Variant == 1)
		{
			for (int32 i = 0; i < 3; ++i)
			{
				Piece(Rig, Cone, FVector(-18.f, 0, 2.f + i * 18.f), FVector(12.f, 12.f, 30.f), Pale, FRotator(70.f, 0, 0));
			}
		}
		else
		{
			Piece(ArmR, Cube, FVector(0, 0, -42.f), FVector(22.f, 22.f, 44.f), Pale);            // frozen club arm
			Piece(Rig, Cone, FVector(0, 30.f, 52.f), FVector(20.f, 20.f, 26.f), Pale, FRotator(0, 0, 25.f));
		}
		break;
	}
	case ERimeEnemyKind::CinderImp:
	{
		BuildHumanoid({ 24.f, 8.f, 8.f, FVector(24.f, 26.f, 30.f), -6.f, -10.f, 16.f, 4.f, 24.f, 6.f, 28.f, 24.f }, Main, Dark, EyeCol);
		BobHeight = 6.f;
		// Tail with an ember on the end.
		USceneComponent* Tail = AddLimb(Rig, FVector(-12.f, 0, -12.f), 28.f, 5.f, Dark, 18.f, 1.f, 0.f, FRotator(-115.f, 0, 0));
		Piece(Tail, Ball, FVector(0, 0, -30.f), FVector(10.f), Glow, FRotator::ZeroRotator, true);
		if (Variant == 0)
		{
			Piece(HeadNode, Cone, FVector(0, 10.f, 15.f), FVector(8.f, 8.f, 26.f), Dark, FRotator(0, 0, 30.f));
			Piece(HeadNode, Cone, FVector(0, -10.f, 15.f), FVector(8.f, 8.f, 26.f), Dark, FRotator(0, 0, -30.f));
		}
		else if (Variant == 1)
		{
			for (int32 i = 0; i < 4; ++i)
			{
				Piece(HeadNode, Cone, FVector(8.f - i * 7.f, 0, 14.f), FVector(6.f, 6.f, 18.f), Glow, FRotator::ZeroRotator, true);
			}
		}
		else
		{
			Piece(Rig, Ball, FVector(8.f, 0, -10.f), FVector(30.f, 32.f, 28.f), Pale);            // pot belly
			Piece(HeadNode, Cone, FVector(0, 0, 16.f), FVector(10.f, 10.f, 16.f), Dark);
		}
		break;
	}
	case ERimeEnemyKind::GlassHound:
	{
		BobHeight = 5.f;
		Piece(Rig, Cube, FVector(0, 0, 6.f), FVector(72.f, 26.f, 28.f), Main);
		Piece(Rig, Cube, FVector(18.f, 0, 10.f), FVector(30.f, 30.f, 32.f), Dark);               // chest
		for (int32 Fore = -1; Fore <= 1; Fore += 2)
		{
			for (int32 Side = -1; Side <= 1; Side += 2)
			{
				const float Off = (Fore * Side > 0) ? 0.f : UE_PI;
				USceneComponent* Leg = AddLimb(Rig, FVector(Fore * 25.f, Side * 12.f, -4.f), 36.f, 8.f, Dark, 46.f, Off, 0.f);
				Piece(Leg, Ball, FVector(3.f, 0, -35.f), FVector(12.f, 10.f, 8.f), Pale);
			}
		}
		HeadNode = MakeNode(Rig, FVector(42.f, 0, 16.f));
		Piece(HeadNode, Cube, FVector(8.f, 0, 0), FVector(30.f, 20.f, 18.f), Main);
		Piece(HeadNode, Cone, FVector(-2.f, 8.f, 14.f), FVector(8.f, 6.f, 16.f), Dark);
		Piece(HeadNode, Cone, FVector(-2.f, -8.f, 14.f), FVector(8.f, 6.f, 16.f), Dark);
		Piece(HeadNode, Ball, FVector(16.f, 7.f, 5.f), FVector(6.f), EyeCol, FRotator::ZeroRotator, true);
		Piece(HeadNode, Ball, FVector(16.f, -7.f, 5.f), FVector(6.f), EyeCol, FRotator::ZeroRotator, true);
		AddLimb(Rig, FVector(-36.f, 0, 14.f), 34.f, 6.f, Main, 22.f, 0.5f, 0.f, FRotator(-125.f, 0, 0));
		if (Variant == 0)
		{
			for (int32 i = 0; i < 3; ++i)
			{
				Piece(Rig, Cone, FVector(-22.f + i * 20.f, 0, 30.f), FVector(10.f, 6.f, 26.f), Glow, FRotator(-15.f, 0, 0), true);
			}
		}
		else if (Variant == 1)
		{
			Piece(HeadNode, Cone, FVector(20.f, 5.f, -13.f), FVector(5.f, 5.f, 16.f), Pale, Down);
			Piece(HeadNode, Cone, FVector(20.f, -5.f, -13.f), FVector(5.f, 5.f, 16.f), Pale, Down);
		}
		else
		{
			Piece(Rig, Cube, FVector(-10.f, 0, 22.f), FVector(40.f, 30.f, 6.f), Pale);
			Piece(Rig, Cube, FVector(22.f, 0, 28.f), FVector(22.f, 34.f, 6.f), Pale);
		}
		break;
	}
	case ERimeEnemyKind::VaultBrute:
	{
		BuildHumanoid({ 70.f, 26.f, 24.f, FVector(64.f, 96.f, 100.f), 10.f, -8.f, 62.f, 52.f, 105.f, 26.f, 34.f, 78.f }, Main, Dark, EyeCol);
		Piece(Rig, Ball, FVector(22.f, 0, -12.f), FVector(60.f, 80.f, 62.f), Pale);              // gut
		BobHeight = 8.f;
		if (Variant == 0)
		{
			Piece(Rig, Cone, FVector(0, 62.f, 74.f), FVector(26.f, 26.f, 40.f), Pale, FRotator(0, 0, 30.f));
			Piece(Rig, Cone, FVector(0, -62.f, 74.f), FVector(26.f, 26.f, 40.f), Pale, FRotator(0, 0, -30.f));
		}
		else if (Variant == 1)
		{
			Piece(ArmR, Cyl, FVector(40.f, 0, -110.f), FVector(12.f, 12.f, 120.f), Dark, FRotator(90.f, 0, 0));   // club
			Piece(ArmR, Ball, FVector(100.f, 0, -110.f), FVector(46.f), Pale);
		}
		else
		{
			for (int32 i = 0; i < 4; ++i)
			{
				const float Ang = i * 90.f + 45.f;
				const FVector Off = FVector(12.f, 0, 0).RotateAngleAxis(Ang, FVector::UpVector);
				Piece(HeadNode, Cone, Off + FVector(0, 0, 20.f), FVector(8.f, 8.f, 18.f), Glow, FRotator::ZeroRotator, true);
			}
			Piece(Rig, Ball, FVector(-34.f, 0, 40.f), FVector(60.f), Dark);                       // boulder on its back
		}
		break;
	}
	case ERimeEnemyKind::Hexlamp:
	{
		bHover = true;
		USceneComponent* Core = MakeNode(Rig, FVector(0, 0, 14.f));
		Piece(Core, Cyl, FVector(0, 0, 22.f), FVector(36.f, 36.f, 5.f), Dark);
		Piece(Core, Cyl, FVector(0, 0, -22.f), FVector(36.f, 36.f, 5.f), Dark);
		for (int32 i = 0; i < 4; ++i)
		{
			const FVector Off = FVector(15.f, 0, 0).RotateAngleAxis(i * 90.f + 45.f, FVector::UpVector);
			Piece(Core, Cyl, Off, FVector(3.f, 3.f, 42.f), Dark);
		}
		Piece(Core, Ball, FVector::ZeroVector, FVector(24.f), Glow, FRotator::ZeroRotator, true);
		for (int32 i = 0; i < 3; ++i)
		{
			Piece(Core, Cone, FVector(0, 0, -34.f - i * 16.f), FVector(14.f - i * 4.f, 14.f - i * 4.f, 16.f), Main, Down);
		}
		HeadNode = Core;
		OrbitNode = MakeNode(Rig, FVector(0, 0, 14.f));
		for (int32 i = 0; i < 3; ++i)
		{
			const FVector Off = FVector(44.f, 0, 0).RotateAngleAxis(i * 120.f, FVector::UpVector);
			Piece(OrbitNode, Cone, Off, FVector(7.f, 7.f, 18.f), Glow, FRotator(0, 0, 20.f), true);
		}
		if (Variant == 0)
		{
			Piece(Core, Cone, FVector(0, 0, 44.f), FVector(40.f, 40.f, 40.f), Main);              // witch-hat
		}
		else if (Variant == 1)
		{
			Piece(Core, Cyl, FVector(0, 0, 40.f), FVector(52.f, 52.f, 3.f), Glow, FRotator(12.f, 0, 0), true);   // halo
		}
		else
		{
			Piece(Core, Cone, FVector(0, 14.f, 36.f), FVector(8.f, 8.f, 26.f), Pale, FRotator(0, 0, 25.f));
			Piece(Core, Cone, FVector(0, -14.f, 36.f), FVector(8.f, 8.f, 26.f), Pale, FRotator(0, 0, -25.f));
		}
		LightRadius = 500.f;
		break;
	}
	case ERimeEnemyKind::ThawWarden:
	{
		BuildHumanoid({ 150.f, 50.f, 48.f, FVector(120.f, 180.f, 190.f), 25.f, -6.f, 118.f, 100.f, 200.f, 50.f, 70.f, 150.f }, Main, Dark, EyeCol);
		BobHeight = 12.f;
		for (int32 i = 0; i < 6; ++i)                                                             // crown of ice
		{
			const FVector Off = FVector(26.f, 0, 0).RotateAngleAxis(i * 60.f, FVector::UpVector);
			Piece(HeadNode, Cone, Off + FVector(0, 0, 42.f), FVector(14.f, 14.f, 46.f), Glow, FRotator::ZeroRotator, true);
		}
		Piece(Rig, Cone, FVector(0, 120.f, 140.f), FVector(60.f, 60.f, 90.f), Pale, FRotator(0, 0, 28.f));
		Piece(Rig, Cone, FVector(0, -120.f, 140.f), FVector(60.f, 60.f, 90.f), Pale, FRotator(0, 0, -28.f));
		Piece(Rig, Ball, FVector(58.f, 0, 40.f), FVector(50.f), Glow, FRotator::ZeroRotator, true);      // frozen heart
		Piece(ArmL, Cube, FVector(0, 0, -190.f), FVector(80.f, 80.f, 80.f), Pale);
		Piece(ArmR, Cube, FVector(0, 0, -190.f), FVector(80.f, 80.f, 80.f), Pale);
		LightRadius = 1500.f;
		break;
	}
	case ERimeEnemyKind::MotherCinder:
	{
		bHover = true;
		Piece(Rig, Cone, FVector(0, 0, -70.f), FVector(210.f, 210.f, 230.f), Dark);               // skirt
		Piece(Rig, Cyl, FVector(0, 0, -150.f), FVector(230.f, 230.f, 10.f), Glow, FRotator::ZeroRotator, true);
		Piece(Rig, Cube, FVector(0, 0, 70.f), FVector(70.f, 100.f, 90.f), Main);
		Piece(Rig, Ball, FVector(34.f, 0, 66.f), FVector(54.f), Glow, FRotator::ZeroRotator, true);       // furnace heart
		for (int32 Side = -1; Side <= 1; Side += 2)
		{
			AddLimb(Rig, FVector(0, Side * 62.f, 100.f), 120.f, 18.f, Main, 14.f, Side > 0 ? 0.f : UE_PI, 140.f, FRotator(20.f, 0, 0));
			AddLimb(Rig, FVector(-10.f, Side * 56.f, 70.f), 100.f, 14.f, Dark, 14.f, Side > 0 ? UE_PI : 0.f, 110.f, FRotator(-10.f, 0, 0));
		}
		HeadNode = MakeNode(Rig, FVector(14.f, 0, 146.f));
		Piece(HeadNode, Ball, FVector::ZeroVector, FVector(58.f), Dark);
		Piece(HeadNode, Ball, FVector(24.f, 13.f, 4.f), FVector(13.f), EyeCol, FRotator::ZeroRotator, true);
		Piece(HeadNode, Ball, FVector(24.f, -13.f, 4.f), FVector(13.f), EyeCol, FRotator::ZeroRotator, true);
		for (int32 i = 0; i < 5; ++i)                                                             // crown of flame
		{
			Piece(HeadNode, Cone, FVector(-4.f, (i - 2) * 13.f, 34.f + (2 - FMath::Abs(i - 2)) * 8.f), FVector(12.f, 12.f, 40.f), Glow, FRotator::ZeroRotator, true);
		}
		OrbitNode = MakeNode(Rig, FVector(0, 0, 20.f));
		for (int32 i = 0; i < 5; ++i)                                                             // orbiting eggs
		{
			const FVector Off = FVector(150.f, 0, 0).RotateAngleAxis(i * 72.f, FVector::UpVector);
			Piece(OrbitNode, Ball, Off + FVector(0, 0, (i % 2) * 30.f), FVector(26.f, 26.f, 34.f), Glow, FRotator::ZeroRotator, true);
		}
		LightRadius = 1500.f;
		break;
	}
	case ERimeEnemyKind::Gravemarshal:
	{
		BuildHumanoid({ 150.f, 36.f, 36.f, FVector(90.f, 130.f, 170.f), 25.f, -5.f, 84.f, 95.f, 150.f, 32.f, 60.f, 145.f }, Dark, Dark * 0.6f, FLinearColor(2.f, 9.f, 2.f));
		BobHeight = 10.f;
		Piece(HeadNode, Cyl, FVector(0, 0, 10.f), FVector(70.f, 70.f, 46.f), Main);               // helm
		Piece(HeadNode, Cone, FVector(-10.f, 0, 58.f), FVector(16.f, 40.f, 60.f), Glow, FRotator(20.f, 0, 0), true);   // plume
		Piece(Rig, Cube, FVector(0, 0, 80.f), FVector(100.f, 190.f, 30.f), Main);                 // pauldrons
		Piece(ArmL, Cube, FVector(44.f, 0, -90.f), FVector(14.f, 150.f, 230.f), Main);            // tower shield
		Piece(ArmL, Ball, FVector(54.f, 0, -80.f), FVector(40.f), Glow, FRotator::ZeroRotator, true);
		Piece(ArmR, Cyl, FVector(90.f, 0, -150.f), FVector(12.f, 12.f, 330.f), Pale, FRotator(90.f, 0, 0));   // lance
		Piece(ArmR, Cone, FVector(270.f, 0, -150.f), FVector(26.f, 26.f, 70.f), Glow, FRotator(-90.f, 0, 0), true);
		LightRadius = 1500.f;
		break;
	}
	}

	if (LightRadius > 0.f)
	{
		UPointLightComponent* L = NewObject<UPointLightComponent>(this);
		L->SetMobility(EComponentMobility::Movable);
		L->SetupAttachment(Rig);
		L->SetRelativeLocation(FVector(0, 0, HH * 0.4f));
		L->RegisterComponent();
		L->SetIntensityUnits(ELightUnits::Unitless);
		L->SetIntensity(S.bBoss ? 14000.f : 3500.f);
		L->SetAttenuationRadius(LightRadius);
		L->SetLightColor(S.Color);
		L->SetCastShadows(false);
	}
}

// ---------------------------------------------------------------- animation

void ARimeEnemy::AnimateRig(float DeltaSeconds)
{
	if (!Rig)
	{
		return;
	}
	const float HH = GetStats().HalfHeight;
	const float Spd = GetVelocity().Size2D();
	const float MoveBlend = FMath::Clamp(Spd / FMath::Max(BaseSpeed * 0.6f, 1.f), 0.f, 1.f);
	WalkPhase += DeltaSeconds * (3.f + Spd / FMath::Max(HH * 0.4f, 10.f));

	const bool bRearing = (State == EState::Windup || State == EState::SlamWindup);
	AttackPose = FMath::FInterpTo(AttackPose, bRearing ? 1.f : 0.f, DeltaSeconds, bRearing ? 9.f : 7.f);

	for (const FLimb& L : Limbs)
	{
		FRotator R = L.Rest;
		R.Pitch += L.Swing * FMath::Sin(WalkPhase + L.Offset) * MoveBlend + L.Raise * AttackPose;
		L.Joint->SetRelativeRotation(R);
	}

	FVector RigLoc(0.f, 0.f, bHover ? FMath::Sin(AgeTime * 2.2f) * 10.f : FMath::Abs(FMath::Sin(WalkPhase)) * BobHeight * MoveBlend);
	FRotator RigRot(-7.f * MoveBlend, 0.f, 0.f);
	float Sc = VisualScale * (1.f + 0.02f * FMath::Sin(AgeTime * 2.5f));   // breathing
	if (FlashTimer > 0.f)
	{
		Sc *= 1.08f;
	}

	switch (State)
	{
	case EState::Rising:
		RigLoc.Z -= 2.f * HH * FMath::Clamp(StateTimer / RiseTime, 0.f, 1.f);
		break;
	case EState::Windup:
	case EState::SlamWindup:
		RigRot.Pitch = 10.f * AttackPose;       // rear back before the blow
		break;
	case EState::Staggered:
		RigRot.Pitch = 14.f;
		RigRot.Roll = FMath::Sin(AgeTime * 28.f) * 9.f;
		break;
	case EState::Charging:
		RigRot.Pitch = -20.f;
		break;
	case EState::Dying:
	{
		const float A = 1.f - FMath::Clamp(StateTimer / DeathTime, 0.f, 1.f);
		RigRot.Pitch = 85.f * A;
		RigLoc.Z -= HH * 0.7f * A;
		Sc *= 1.f - 0.6f * A;
		break;
	}
	default:
		break;
	}

	Rig->SetRelativeLocationAndRotation(RigLoc, RigRot);
	Rig->SetRelativeScale3D(FVector(Sc));
	if (HeadNode && State != EState::Dying)
	{
		HeadNode->SetRelativeRotation(FRotator(FMath::Sin(AgeTime * 1.7f) * 5.f - 20.f * AttackPose, FMath::Sin(AgeTime * 1.1f) * 9.f, 0.f));
	}
	if (OrbitNode)
	{
		OrbitNode->SetRelativeRotation(FRotator(0.f, AgeTime * 120.f, 0.f));
	}
}

// ---------------------------------------------------------------- damage

bool ARimeEnemy::ApplyHit(float Damage, const FVector& PushDir)
{
	if (bDead)
	{
		return false;
	}
	Health -= Damage;
	FlashTimer = 0.09f;
	for (UMaterialInstanceDynamic* M : PartMaterials)
	{
		if (M) M->SetVectorParameterValue(TEXT("Color"), FLinearColor(6.f, 6.f, 6.f));
	}
	if (GameMode)
	{
		GameMode->PlaySfxAt(ERimeSfx::EnemyHit, GetActorLocation(), 0.7f, FMath::FRandRange(0.85f, 1.2f));
	}
	if (Health <= 0.f)
	{
		bDead = true;
		State = EState::Dying;
		StateTimer = DeathTime;
		GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		GetCharacterMovement()->DisableMovement();
		if (GameMode)
		{
			GameMode->PlaySfxAt(GetStats().bBoss ? ERimeSfx::BossRoar : ERimeSfx::EnemyDie, GetActorLocation(), 0.9f, FMath::FRandRange(0.85f, 1.15f));
			GameMode->OnEnemyKilled(this);
		}
		return true;
	}
	if (!GetStats().bBoss && !PushDir.IsNearlyZero() && State != EState::Rising)
	{
		LaunchCharacter(PushDir.GetSafeNormal2D() * 260.f + FVector(0, 0, 90.f), true, false);
	}
	return false;
}

void ARimeEnemy::Stagger(float Seconds)
{
	if (bDead || State == EState::Rising)
	{
		return;
	}
	if (State == EState::Charging)
	{
		GetCharacterMovement()->MaxWalkSpeed = BaseSpeed;
	}
	State = EState::Staggered;
	StateTimer = GetStats().bBoss ? Seconds * 0.5f : Seconds;
	AttackTimer = GetStats().AttackInterval;
}

// ---------------------------------------------------------------- movement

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
		P->Launch(GameMode, Dir, Speed, Damage, GetStats().Color * 6.f);
	}
	GameMode->PlaySfxAt(ERimeSfx::EnemyBolt, From, 0.6f, FMath::FRandRange(0.9f, 1.2f));
}

// ---------------------------------------------------------------- bosses

bool ARimeEnemy::TickBoss(float DeltaSeconds, ARimePlayer* Player, float Dist)
{
	const FVector Me = GetActorLocation();
	const FVector Them = Player->GetActorLocation();

	if (State == EState::SlamWindup)
	{
		StateTimer -= DeltaSeconds;
		if (StateTimer <= 0.f)
		{
			State = EState::Normal;
			const FVector Feet = Me - FVector(0, 0, GetStats().HalfHeight - 6.f);
			GameMode->PlaySfxAt(ERimeSfx::BossSlam, Me, 1.f, 1.f);
			ARimeFX::Emit(GameMode, Feet, GameMode->CylinderMesh, FLinearColor(3.f, 7.f, 10.f), FVector(100.f, 100.f, 30.f), FVector(SlamRadius * 2.f, SlamRadius * 2.f, 4.f), 0.3f);
			GameMode->Burst(Feet, FLinearColor(0.8f, 0.95f, 1.f), 22, 900.f, 22.f, 0.7f, 1200.f, false);
			// The shockwave rolls along the floor: jumping clears it.
			if (FVector::Dist2D(Me, Them) < SlamRadius && !Player->GetCharacterMovement()->IsFalling())
			{
				Player->ReceiveDamage(45.f);
			}
		}
		return true;
	}
	if (State == EState::Charging)
	{
		StateTimer -= DeltaSeconds;
		AddMovementInput(ChargeDir, 1.f);
		if (!bChargeHit && Dist < GetStats().AttackRange)
		{
			bChargeHit = true;
			Player->ReceiveHit(40.f, this, true);
		}
		if (StateTimer <= 0.f)
		{
			State = EState::Normal;
			GetCharacterMovement()->MaxWalkSpeed = BaseSpeed;
		}
		return true;
	}
	if (State != EState::Normal)
	{
		return false;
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
			State = EState::SlamWindup;
			StateTimer = 1.2f;
			AbilityTimer = 6.f;
			GameMode->PlaySfxAt(ERimeSfx::EnemyGrowl, Me, 1.f, 0.6f);
			// Telegraph ring on the floor.
			const FVector Feet = Me - FVector(0, 0, GetStats().HalfHeight - 4.f);
			ARimeFX::Emit(GameMode, Feet, GameMode->CylinderMesh, FLinearColor(1.f, 3.f, 6.f), FVector(SlamRadius * 2.f, SlamRadius * 2.f, 3.f), FVector(SlamRadius * 2.f, SlamRadius * 2.f, 3.f), 1.2f);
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
		GameMode->PlaySfxAt(ERimeSfx::FireCast, Me, 0.9f, 0.7f);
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
			State = EState::Charging;
			StateTimer = 2.2f;
			AbilityTimer = 7.f;
			bChargeHit = false;
			ChargeDir = (Them - Me).GetSafeNormal2D();   // direction is locked: sidestep it
			GetCharacterMovement()->MaxWalkSpeed = BaseSpeed * 3.2f;
			GameMode->PlaySfxAt(ERimeSfx::BossRoar, Me, 0.8f, 1.3f);
			return true;
		}
		break;
	default:
		break;
	}
	return false;
}

// ---------------------------------------------------------------- tick

void ARimeEnemy::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	AgeTime += DeltaSeconds;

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
	AnimateRig(DeltaSeconds);

	if (State == EState::Dying)
	{
		StateTimer -= DeltaSeconds;
		if (StateTimer <= 0.f)
		{
			if (GameMode)
			{
				const bool bBig = GetStats().bBoss;
				GameMode->Burst(GetActorLocation(), GetStats().Color * 4.f, bBig ? 40 : 10, bBig ? 1100.f : 480.f, bBig ? 30.f : 13.f, bBig ? 1.2f : 0.6f);
			}
			Destroy();
		}
		return;
	}
	if (State == EState::Rising)
	{
		StateTimer -= DeltaSeconds;
		if (StateTimer <= 0.f)
		{
			State = EState::Normal;
		}
		return;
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

	if (State == EState::Staggered)
	{
		StateTimer -= DeltaSeconds;
		if (StateTimer <= 0.f)
		{
			State = EState::Normal;
		}
		return;
	}

	if (State == EState::Windup)
	{
		// Telegraphed melee: arms go up, then the blow lands. This is the window to parry.
		FaceToward(Them);
		StateTimer -= DeltaSeconds;
		if (StateTimer <= 0.f)
		{
			State = EState::Normal;
			AttackPose = 0.35f;
			AttackTimer = S.AttackInterval;
			if (Dist < S.AttackRange * 1.3f)
			{
				Player->ReceiveHit(S.Damage, this, true);
			}
		}
		return;
	}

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
		FaceToward(Them);
		if (AttackTimer <= 0.f)
		{
			State = EState::Windup;
			StateTimer = S.bBoss ? 0.65f : (Kind == ERimeEnemyKind::VaultBrute ? 0.7f : 0.45f);
			GameMode->PlaySfxAt(ERimeSfx::EnemyGrowl, Me, 0.7f, S.bBoss ? 0.7f : FMath::FRandRange(0.9f, 1.4f));
		}
		return;
	}

	MoveToward(GameMode->GetMoveGoal(Me, Them));
}
