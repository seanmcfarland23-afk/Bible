#include "RimeGameMode.h"
#include "RimePlayer.h"
#include "RimeEnemy.h"
#include "RimeHUD.h"
#include "RimeInteractable.h"

#include "Components/ExponentialHeightFogComponent.h"
#include "Components/LightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/DirectionalLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PointLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "GameFramework/PlayerStart.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
	const float NaveHalf = 2000.f;
	const float WallH = 900.f;
	const float WallT = 100.f;
	const float DoorHalf = 250.f;
	const float DoorH = 600.f;

	const FLinearColor IceStone(0.32f, 0.40f, 0.50f);
	const FLinearColor DarkStone(0.14f, 0.16f, 0.21f);
	const FLinearColor BoneStone(0.55f, 0.52f, 0.45f);
	const FLinearColor ScorchStone(0.28f, 0.15f, 0.12f);
	const FLinearColor BellStone(0.30f, 0.33f, 0.22f);

	// Door centre on the nave wall, and the normal pointing into the wing.
	struct FDoor { FVector Center; FVector Normal; };
	const FDoor& DoorOf(ERimeZone Zone)
	{
		static const FDoor Doors[(int32)ERimeZone::Count] = {
			{ FVector::ZeroVector, FVector::ZeroVector },
			{ FVector(0.f, -NaveHalf, 0.f), FVector(0.f, -1.f, 0.f) },  // Ossuary
			{ FVector(0.f,  NaveHalf, 0.f), FVector(0.f,  1.f, 0.f) },  // Furnace
			{ FVector(NaveHalf, 0.f, 0.f),  FVector(1.f,  0.f, 0.f) },  // Bellcourt
		};
		return Doors[(int32)Zone];
	}
}

ARimeGameMode::ARimeGameMode()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bStartWithTickEnabled = true;

	DefaultPawnClass = ARimePlayer::StaticClass();
	HUDClass = ARimeHUD::StaticClass();

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cone(TEXT("/Engine/BasicShapes/Cone.Cone"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Mat(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	CubeMesh = Cube.Object;
	SphereMesh = Sphere.Object;
	ConeMesh = Cone.Object;
	CylinderMesh = Cylinder.Object;
	BaseMaterial = Mat.Object;
}

void ARimeGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
	Super::InitGame(MapName, Options, ErrorMessage);
	// Built here (before login) so the floor and PlayerStart exist when the pawn spawns.
	BuildArena();
}

// ---------------------------------------------------------------- building

UMaterialInstanceDynamic* ARimeGameMode::Tint(UStaticMeshComponent* Comp, const FLinearColor& Color) const
{
	if (!Comp || !BaseMaterial)
	{
		return nullptr;
	}
	UMaterialInstanceDynamic* M = UMaterialInstanceDynamic::Create(BaseMaterial, Comp);
	M->SetVectorParameterValue(TEXT("Color"), Color);
	Comp->SetMaterial(0, M);
	return M;
}

AStaticMeshActor* ARimeGameMode::AddBlock(const FVector& Center, const FVector& Size, const FLinearColor& Color, bool bCollide, UStaticMesh* Mesh)
{
	FActorSpawnParameters SP;
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AStaticMeshActor* A = GetWorld()->SpawnActor<AStaticMeshActor>(AStaticMeshActor::StaticClass(), FTransform(Center), SP);
	if (!A)
	{
		return nullptr;
	}
	UStaticMeshComponent* C = A->GetStaticMeshComponent();
	C->SetMobility(EComponentMobility::Movable);
	C->SetStaticMesh(Mesh ? Mesh : CubeMesh.Get());
	C->SetCollisionProfileName(bCollide ? TEXT("BlockAll") : TEXT("NoCollision"));
	A->SetActorScale3D(Size / 100.f);
	Tint(C, Color);
	return A;
}

void ARimeGameMode::WallX(float X, float Y0, float Y1, const FLinearColor& C)
{
	AddBlock(FVector(X, (Y0 + Y1) * 0.5f, WallH * 0.5f), FVector(WallT, Y1 - Y0, WallH), C);
}

void ARimeGameMode::WallY(float Y, float X0, float X1, const FLinearColor& C)
{
	AddBlock(FVector((X0 + X1) * 0.5f, Y, WallH * 0.5f), FVector(X1 - X0, WallT, WallH), C);
}

void ARimeGameMode::AddLamp(const FVector& Where, const FLinearColor& Color, float Intensity, float Radius)
{
	APointLight* L = GetWorld()->SpawnActor<APointLight>(APointLight::StaticClass(), FTransform(Where));
	if (!L)
	{
		return;
	}
	if (UPointLightComponent* PL = Cast<UPointLightComponent>(L->GetLightComponent()))
	{
		PL->SetMobility(EComponentMobility::Movable);
		PL->SetIntensityUnits(ELightUnits::Unitless);
		PL->SetIntensity(Intensity);
		PL->SetAttenuationRadius(Radius);
		PL->SetLightColor(Color);
		PL->SetCastShadows(false);
	}
	// Brazier body under the light.
	AddBlock(FVector(Where.X, Where.Y, 60.f), FVector(70.f, 70.f, 120.f), DarkStone, true, CylinderMesh);
	AddBlock(FVector(Where.X, Where.Y, 140.f), FVector(50.f), Color * 3.f, false, SphereMesh);
}

ARimeInteractable* ARimeGameMode::AddInteractable(ERimeInteractKind Kind, int32 Cost, int32 Param, const FVector& Center, const FVector& Size, const FLinearColor& Color)
{
	ARimeInteractable* I = GetWorld()->SpawnActor<ARimeInteractable>(ARimeInteractable::StaticClass(), FTransform(Center));
	if (I)
	{
		I->Setup(this, Kind, Cost, Param, Size, Color);
		Interactables.Add(I);
	}
	return I;
}

void ARimeGameMode::BuildArena()
{
	UWorld* World = GetWorld();
	if (!World || !CubeMesh)
	{
		return;
	}
	const float H = NaveHalf;

	// Floor: one slab under everything.
	AddBlock(FVector(1000.f, 0.f, -50.f), FVector(9000.f, 10000.f, 100.f), FLinearColor(0.20f, 0.26f, 0.34f));

	// --- The Nave (start room) ---
	WallX(-H, -H, H, IceStone);                       // solid south wall
	WallX(H, -H, -DoorHalf, IceStone);                // north wall, door to Bellcourt
	WallX(H, DoorHalf, H, IceStone);
	AddBlock(FVector(H, 0.f, (DoorH + WallH) * 0.5f), FVector(WallT, DoorHalf * 2.f, WallH - DoorH), IceStone);
	WallY(-H, -H, -DoorHalf, IceStone);               // west wall, door to Ossuary
	WallY(-H, DoorHalf, H, IceStone);
	AddBlock(FVector(0.f, -H, (DoorH + WallH) * 0.5f), FVector(DoorHalf * 2.f, WallT, WallH - DoorH), IceStone);
	WallY(H, -H, -DoorHalf, IceStone);                // east wall, door to Furnace
	WallY(H, DoorHalf, H, IceStone);
	AddBlock(FVector(0.f, H, (DoorH + WallH) * 0.5f), FVector(DoorHalf * 2.f, WallT, WallH - DoorH), IceStone);

	for (float SX : { -900.f, 900.f })
	{
		for (float SY : { -900.f, 900.f })
		{
			AddBlock(FVector(SX, SY, WallH * 0.5f), FVector(220.f, 220.f, WallH), DarkStone);
		}
	}
	// Broken dais in the middle: low cover you can jump onto.
	AddBlock(FVector(0.f, 0.f, 20.f), FVector(500.f, 500.f, 40.f), DarkStone, true, CylinderMesh);

	// --- The Ossuary (west, -Y) ---
	WallY(-4400.f, -1200.f, 1200.f, BoneStone);
	WallX(-1200.f, -4400.f, -H, BoneStone);
	WallX(1200.f, -4400.f, -H, BoneStone);
	AddBlock(FVector(-500.f, -3200.f, 75.f), FVector(160.f, 600.f, 150.f), BoneStone);   // crypt slabs
	AddBlock(FVector(500.f, -3200.f, 75.f), FVector(160.f, 600.f, 150.f), BoneStone);

	// --- The Furnace (east, +Y) ---
	WallY(4400.f, -1200.f, 1200.f, ScorchStone);
	WallX(-1200.f, H, 4400.f, ScorchStone);
	WallX(1200.f, H, 4400.f, ScorchStone);
	AddBlock(FVector(0.f, 3300.f, 200.f), FVector(400.f, 400.f, 400.f), ScorchStone, true, CylinderMesh); // dead kiln

	// --- The Bellcourt (north, +X) ---
	WallX(4800.f, -1400.f, 1400.f, BellStone);
	WallY(-1400.f, H, 4800.f, BellStone);
	WallY(1400.f, H, 4800.f, BellStone);
	AddBlock(FVector(3300.f, -800.f, WallH * 0.5f), FVector(180.f, 180.f, WallH), DarkStone);
	AddBlock(FVector(3300.f, 800.f, WallH * 0.5f), FVector(180.f, 180.f, WallH), DarkStone);

	// --- Lighting: open-topped glacier crevasse, cold moonlight plus braziers ---
	if (ADirectionalLight* Moon = World->SpawnActor<ADirectionalLight>(ADirectionalLight::StaticClass(), FTransform(FRotator(-55.f, 35.f, 0.f))))
	{
		Moon->GetLightComponent()->SetMobility(EComponentMobility::Movable);
		Moon->GetLightComponent()->SetIntensity(2.5f);
		Moon->GetLightComponent()->SetLightColor(FLinearColor(0.60f, 0.75f, 1.00f));
	}
	if (ADirectionalLight* Fill = World->SpawnActor<ADirectionalLight>(ADirectionalLight::StaticClass(), FTransform(FRotator(-40.f, 215.f, 0.f))))
	{
		Fill->GetLightComponent()->SetMobility(EComponentMobility::Movable);
		Fill->GetLightComponent()->SetIntensity(0.8f);
		Fill->GetLightComponent()->SetLightColor(FLinearColor(0.45f, 0.55f, 0.80f));
		Fill->GetLightComponent()->SetCastShadows(false);
	}
	if (AExponentialHeightFog* Fog = World->SpawnActor<AExponentialHeightFog>(AExponentialHeightFog::StaticClass(), FTransform(FVector(0.f, 0.f, 100.f))))
	{
		Fog->GetComponent()->SetMobility(EComponentMobility::Movable);
		Fog->GetComponent()->SetFogDensity(0.035f);
		Fog->GetComponent()->SetFogInscatteringColor(FLinearColor(0.20f, 0.32f, 0.48f));
	}
	const FLinearColor Cold(0.35f, 0.65f, 1.f), Warm(1.f, 0.45f, 0.12f), Sick(0.55f, 1.f, 0.35f), Pale(0.9f, 0.85f, 0.7f);
	AddLamp(FVector(-1700.f, -1700.f, 260.f), Cold, 9000.f, 2200.f);
	AddLamp(FVector(-1700.f, 1700.f, 260.f), Cold, 9000.f, 2200.f);
	AddLamp(FVector(1700.f, -1700.f, 260.f), Cold, 9000.f, 2200.f);
	AddLamp(FVector(1700.f, 1700.f, 260.f), Cold, 9000.f, 2200.f);
	AddLamp(FVector(-1000.f, -4200.f, 260.f), Pale, 9000.f, 2200.f);
	AddLamp(FVector(1000.f, -4200.f, 260.f), Pale, 9000.f, 2200.f);
	AddLamp(FVector(-1000.f, 4200.f, 260.f), Warm, 12000.f, 2400.f);
	AddLamp(FVector(1000.f, 4200.f, 260.f), Warm, 12000.f, 2400.f);
	AddLamp(FVector(4600.f, -1200.f, 260.f), Sick, 9000.f, 2200.f);
	AddLamp(FVector(4600.f, 1200.f, 260.f), Sick, 9000.f, 2200.f);

	// --- Spawn points (breaches) ---
	SpawnPoints[(int32)ERimeZone::Nave] = { FVector(-1650.f, -1300.f, 0.f), FVector(-1650.f, 1300.f, 0.f), FVector(1650.f, -1300.f, 0.f), FVector(1650.f, 1300.f, 0.f), FVector(-1700.f, 0.f, 0.f) };
	SpawnPoints[(int32)ERimeZone::Ossuary] = { FVector(-900.f, -4100.f, 0.f), FVector(0.f, -3900.f, 0.f), FVector(900.f, -4100.f, 0.f) };
	SpawnPoints[(int32)ERimeZone::Furnace] = { FVector(-900.f, 4100.f, 0.f), FVector(0.f, 3900.f, 0.f), FVector(900.f, 4100.f, 0.f) };
	SpawnPoints[(int32)ERimeZone::Bellcourt] = { FVector(4500.f, -900.f, 0.f), FVector(4300.f, 500.f, 0.f), FVector(4500.f, 900.f, 0.f) };

	// --- Things to spend points on ---
	const FLinearColor GateCol(0.45f, 0.75f, 0.95f);
	AddInteractable(ERimeInteractKind::Gate, 750, (int32)ERimeZone::Ossuary, FVector(0.f, -H, DoorH * 0.5f), FVector(DoorHalf * 2.f, 140.f, DoorH), GateCol);
	AddInteractable(ERimeInteractKind::Gate, 1000, (int32)ERimeZone::Furnace, FVector(0.f, H, DoorH * 0.5f), FVector(DoorHalf * 2.f, 140.f, DoorH), GateCol);
	AddInteractable(ERimeInteractKind::Gate, 1500, (int32)ERimeZone::Bellcourt, FVector(H, 0.f, DoorH * 0.5f), FVector(140.f, DoorHalf * 2.f, DoorH), GateCol);

	AddInteractable(ERimeInteractKind::WallBuy, RimeWeapon(1).Cost, 1, FVector(-H + 80.f, -600.f, 150.f), FVector(60.f, 220.f, 110.f), RimeWeapon(1).Color);
	AddInteractable(ERimeInteractKind::WallBuy, RimeWeapon(2).Cost, 2, FVector(0.f, -4400.f + 80.f, 150.f), FVector(220.f, 60.f, 110.f), RimeWeapon(2).Color);
	AddInteractable(ERimeInteractKind::WallBuy, RimeWeapon(3).Cost, 3, FVector(0.f, 4400.f - 80.f, 150.f), FVector(220.f, 60.f, 110.f), RimeWeapon(3).Color);
	AddInteractable(ERimeInteractKind::AmmoCache, 500, 0, FVector(-H + 110.f, 600.f, 60.f), FVector(120.f, 180.f, 120.f), FLinearColor(0.30f, 0.40f, 0.20f));
	AddInteractable(ERimeInteractKind::Forge, 5000, 0, FVector(4300.f, 0.f, 110.f), FVector(220.f, 320.f, 220.f), FLinearColor(0.50f, 0.90f, 1.00f));

	// Player start: centre of the nave, on the dais, facing the Bellcourt gate.
	FActorSpawnParameters SP;
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	World->SpawnActor<APlayerStart>(APlayerStart::StaticClass(), FTransform(FVector(-400.f, 0.f, 140.f)), SP);
}

// ---------------------------------------------------------------- navigation

ERimeZone ARimeGameMode::ZoneOf(const FVector& P) const
{
	if (P.Y < -NaveHalf) return ERimeZone::Ossuary;
	if (P.Y > NaveHalf) return ERimeZone::Furnace;
	if (P.X > NaveHalf) return ERimeZone::Bellcourt;
	return ERimeZone::Nave;
}

FVector ARimeGameMode::GetMoveGoal(const FVector& From, const FVector& To) const
{
	const ERimeZone A = ZoneOf(From);
	const ERimeZone B = ZoneOf(To);
	if (A == B)
	{
		return To;
	}
	// Leave our own wing first; otherwise head for the target's wing door.
	const bool bLeaving = (A != ERimeZone::Nave);
	const FDoor& Door = DoorOf(bLeaving ? A : B);
	const float Side = bLeaving ? 1.f : -1.f;
	const FVector Near = Door.Center + Door.Normal * Side * 220.f;
	const FVector Far = Door.Center - Door.Normal * Side * 220.f;

	FVector Rel = From - Door.Center;
	Rel.Z = 0.f;
	const float Lateral = (Rel - Door.Normal * FVector::DotProduct(Rel, Door.Normal)).Size();
	FVector Goal = (Lateral > 120.f) ? Near : Far;
	Goal.Z = From.Z;
	return Goal;
}

ARimeInteractable* ARimeGameMode::FindInteractable(const FVector& From, float Reach) const
{
	ARimeInteractable* Best = nullptr;
	float BestSq = Reach * Reach;
	for (ARimeInteractable* I : Interactables)
	{
		if (!IsValid(I))
		{
			continue;
		}
		const float Sq = I->GetComponentsBoundingBox().ComputeSquaredDistanceToPoint(From);
		if (Sq <= BestSq)
		{
			BestSq = Sq;
			Best = I;
		}
	}
	return Best;
}

void ARimeGameMode::OpenWing(ERimeZone Zone)
{
	bZoneOpen[(int32)Zone] = true;
	static const TCHAR* Names[] = { TEXT("The Nave"), TEXT("The Ossuary"), TEXT("The Furnace"), TEXT("The Bellcourt") };
	ShowBanner(FString::Printf(TEXT("%s is open"), Names[(int32)Zone]), 3.f);
}

// ---------------------------------------------------------------- waves

void ARimeGameMode::StartWave()
{
	++Wave;
	ToSpawn = FMath::Min(6 + Wave * 3, 60);
	HealthMul = (Wave <= 10) ? 1.f + 0.15f * (Wave - 1) : 2.35f * FMath::Pow(1.1f, float(Wave - 10));
	SpeedMul = FMath::Min(1.f + 0.03f * Wave, 1.5f);
	SpawnTimer = 1.5f;
	bBossPending = (Wave >= 5 && Wave % 5 == 0);
	ShowBanner(bBossPending ? FString::Printf(TEXT("WAVE %d  -  something vast is waking"), Wave) : FString::Printf(TEXT("WAVE %d"), Wave));
}

ERimeEnemyKind ARimeGameMode::PickKind() const
{
	struct FEntry { ERimeEnemyKind Kind; int32 FromWave; float Weight; };
	static const FEntry Entries[] = {
		{ ERimeEnemyKind::Rimecrawler, 1, 6.f },
		{ ERimeEnemyKind::CinderImp,   2, 3.f },
		{ ERimeEnemyKind::GlassHound,  4, 2.f },
		{ ERimeEnemyKind::Hexlamp,     6, 1.5f },
		{ ERimeEnemyKind::VaultBrute,  8, 1.f },
	};
	float Total = 0.f;
	for (const FEntry& E : Entries)
	{
		if (Wave >= E.FromWave) Total += E.Weight;
	}
	float Roll = FMath::FRandRange(0.f, Total);
	for (const FEntry& E : Entries)
	{
		if (Wave < E.FromWave) continue;
		Roll -= E.Weight;
		if (Roll <= 0.f) return E.Kind;
	}
	return ERimeEnemyKind::Rimecrawler;
}

FVector ARimeGameMode::PickSpawn() const
{
	const APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0);
	const FVector PlayerLoc = Player ? Player->GetActorLocation() : FVector::ZeroVector;
	TArray<FVector> Far, Any;
	for (int32 Z = 0; Z < (int32)ERimeZone::Count; ++Z)
	{
		if (!bZoneOpen[Z]) continue;
		for (const FVector& P : SpawnPoints[Z])
		{
			Any.Add(P);
			if (FVector::Dist2D(P, PlayerLoc) > 1000.f) Far.Add(P);
		}
	}
	const TArray<FVector>& Pool = Far.Num() > 0 ? Far : Any;
	if (Pool.Num() == 0)
	{
		return FVector(1500.f, 0.f, 0.f);
	}
	const FVector Base = Pool[FMath::RandRange(0, Pool.Num() - 1)];
	return Base + FVector(FMath::FRandRange(-120.f, 120.f), FMath::FRandRange(-120.f, 120.f), 0.f);
}

ARimeEnemy* ARimeGameMode::SpawnEnemy(ERimeEnemyKind Kind, const FVector& Where)
{
	const FRimeEnemyStats& S = RimeEnemyStats(Kind);
	FActorSpawnParameters SP;
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	const FVector Loc(Where.X, Where.Y, S.HalfHeight + 8.f);
	ARimeEnemy* E = GetWorld()->SpawnActor<ARimeEnemy>(ARimeEnemy::StaticClass(), FTransform(Loc), SP);
	if (E)
	{
		// Bosses scale per appearance rather than per wave.
		const float HM = S.bBoss ? 1.f + 0.6f * float(FMath::Max(Wave / 5 - 1, 0)) : HealthMul;
		E->Configure(this, Kind, HM, S.bBoss ? 1.f : SpeedMul);
		++Alive;
	}
	return E;
}

void ARimeGameMode::OnEnemyKilled(ARimeEnemy* Enemy)
{
	Alive = FMath::Max(Alive - 1, 0);
	++Kills;
	if (ARimePlayer* P = Cast<ARimePlayer>(UGameplayStatics::GetPlayerPawn(this, 0)))
	{
		P->AddPoints(Enemy->GetStats().Bounty);
	}
	if (Enemy->GetStats().bBoss)
	{
		ShowBanner(FString::Printf(TEXT("%s has fallen"), Enemy->GetStats().Name));
	}
}

void ARimeGameMode::OnPlayerDied()
{
	bGameOver = true;
}

void ARimeGameMode::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	BannerTime = FMath::Max(BannerTime - DeltaSeconds, 0.f);
	if (bGameOver)
	{
		return;
	}

	if (Intermission > 0.f)
	{
		Intermission -= DeltaSeconds;
		if (Intermission <= 0.f)
		{
			StartWave();
		}
		return;
	}

	SpawnTimer -= DeltaSeconds;
	if (SpawnTimer <= 0.f && Alive < 24)
	{
		if (bBossPending && ToSpawn <= FMath::Min(6 + Wave * 3, 60) / 2)
		{
			// Boss arrives mid-wave, cycling through the three.
			static const ERimeEnemyKind Bosses[] = { ERimeEnemyKind::ThawWarden, ERimeEnemyKind::MotherCinder, ERimeEnemyKind::Gravemarshal };
			Boss = SpawnEnemy(Bosses[(Wave / 5 - 1) % 3], PickSpawn());
			bBossPending = false;
			if (Boss.IsValid())
			{
				ShowBanner(Boss->GetStats().Name, 5.f);
			}
			SpawnTimer = 2.f;
		}
		else if (ToSpawn > 0)
		{
			SpawnEnemy(PickKind(), PickSpawn());
			--ToSpawn;
			SpawnTimer = FMath::Max(1.6f - 0.08f * Wave, 0.35f);
		}
	}

	if (ToSpawn <= 0 && Alive <= 0 && !bBossPending)
	{
		Intermission = 9.f;
		if (ARimePlayer* P = Cast<ARimePlayer>(UGameplayStatics::GetPlayerPawn(this, 0)))
		{
			P->AddPoints(100 + Wave * 25);
		}
		ShowBanner(FString::Printf(TEXT("Wave %d survived"), Wave), 3.f);
	}
}
