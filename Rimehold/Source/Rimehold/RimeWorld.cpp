// Everything that makes the vault feel alive: room dressing, animated props, particles,
// the sky with its day/night cycle, and sound playback. Part of ARimeGameMode.

#include "RimeGameMode.h"
#include "RimeAudio.h"
#include "RimeFX.h"

#include "Components/AudioComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/DirectionalLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PointLight.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/SkyLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundWaveProcedural.h"

namespace
{
	const float RoomHalf = 2000.f;       // must match NaveHalf in RimeGameMode.cpp
	const float RoomWallH = 900.f;
	const float RoomDoorH = 600.f;
	const float DayLengthSeconds = 300.f;
	const float SkyDistance = 52000.f;
	const FRotator PointDown(180.f, 0.f, 0.f);
}

// ---------------------------------------------------------------- small helpers

FVector ARimeGameMode::ViewLocation() const
{
	const APawn* Pawn = UGameplayStatics::GetPlayerPawn(this, 0);
	return Pawn ? Pawn->GetActorLocation() : FVector(0.f, 0.f, 100.f);
}

void ARimeGameMode::Attach(AActor* Child, AActor* Parent) const
{
	if (Child && Parent)
	{
		Child->AttachToActor(Parent, FAttachmentTransformRules::KeepWorldTransform);
	}
}

void ARimeGameMode::AddProp(AActor* Target, ERimeAnim Anim, float Rate, float Amp)
{
	if (!Target)
	{
		return;
	}
	FRimeAnimProp P;
	P.Actor = Target;
	P.Anim = Anim;
	P.BaseLoc = Target->GetActorLocation();
	P.BaseRot = Target->GetActorRotation();
	P.BaseScale = Target->GetActorScale3D();
	P.Phase = FMath::FRandRange(0.f, 6.28f);
	P.Rate = Rate;
	P.Amp = Amp;
	AnimProps.Add(P);
}

UPointLightComponent* ARimeGameMode::AddLight(const FVector& Where, const FLinearColor& Color, float Intensity, float Radius, bool bFlicker)
{
	APointLight* L = GetWorld()->SpawnActor<APointLight>(APointLight::StaticClass(), FTransform(Where));
	UPointLightComponent* PL = L ? Cast<UPointLightComponent>(L->GetLightComponent()) : nullptr;
	if (!PL)
	{
		return nullptr;
	}
	PL->SetMobility(EComponentMobility::Movable);
	PL->SetIntensityUnits(ELightUnits::Unitless);
	PL->SetIntensity(Intensity);
	PL->SetAttenuationRadius(Radius);
	PL->SetLightColor(Color);
	PL->SetCastShadows(false);
	if (bFlicker)
	{
		FRimeFlicker F;
		F.Lamp = PL;
		F.Base = Intensity;
		F.Phase = FMath::FRandRange(0.f, 20.f);
		Flickers.Add(F);
	}
	return PL;
}

void ARimeGameMode::AddBrazier(const FVector& Where, const FLinearColor& Color, float Intensity, float Radius)
{
	const FLinearColor Iron(0.16f, 0.15f, 0.20f);
	AddBlock(FVector(Where.X, Where.Y, 45.f), FVector(30.f, 30.f, 90.f), Iron, true, CylinderMesh);
	AddBlock(FVector(Where.X, Where.Y, 110.f), FVector(110.f, 110.f, 50.f), Iron, false, ConeMesh, PointDown);
	AddBlock(FVector(Where.X, Where.Y, 138.f), FVector(100.f, 100.f, 10.f), Color * 5.f, false, CylinderMesh, FRotator::ZeroRotator, true);
	AStaticMeshActor* Flame = AddBlock(FVector(Where.X, Where.Y, 190.f), FVector(64.f, 64.f, 110.f), Color * 7.f, false, ConeMesh, FRotator::ZeroRotator, true);
	AddProp(Flame, ERimeAnim::Flame, 1.f, 0.16f);
	AStaticMeshActor* Core = AddBlock(FVector(Where.X, Where.Y, 170.f), FVector(34.f, 34.f, 70.f), FLinearColor(10.f, 9.f, 5.f), false, ConeMesh, FRotator::ZeroRotator, true);
	AddProp(Core, ERimeAnim::Flame, 1.4f, 0.2f);
	AddLight(FVector(Where.X, Where.Y, 260.f), Color, Intensity, Radius, true);

	FRimeEmitter E;
	E.Loc = FVector(Where.X, Where.Y, 220.f);
	E.Color = Color * 8.f;
	E.Rate = 2.5f;
	E.Size = 9.f;
	E.Rise = 170.f;
	Emitters.Add(E);
}

void ARimeGameMode::AddCloth(const FVector& Center, bool bFaceX, const FLinearColor& Color)
{
	// A wall hanging: rod, cloth, pointed tail and a glowing emblem, swaying gently.
	const FLinearColor Gold(1.f, 0.74f, 0.18f);
	const FVector ClothSize = bFaceX ? FVector(8.f, 170.f, 360.f) : FVector(170.f, 8.f, 360.f);
	AStaticMeshActor* Cloth = AddBlock(Center, ClothSize, Color, false);
	AddBlock(Center + FVector(0, 0, 190.f), bFaceX ? FVector(14.f, 210.f, 14.f) : FVector(210.f, 14.f, 14.f), Gold, false);
	AStaticMeshActor* Tail = AddBlock(Center - FVector(0, 0, 215.f), bFaceX ? FVector(8.f, 120.f, 120.f) : FVector(120.f, 8.f, 120.f), Color, false,
		nullptr, bFaceX ? FRotator(0.f, 0.f, 45.f) : FRotator(45.f, 0.f, 0.f));
	AStaticMeshActor* Emblem = AddBlock(Center + FVector(0, 0, 40.f), bFaceX ? FVector(12.f, 70.f, 70.f) : FVector(70.f, 12.f, 70.f), Gold * 4.f, false,
		nullptr, bFaceX ? FRotator(0.f, 0.f, 45.f) : FRotator(45.f, 0.f, 0.f), true);
	Attach(Tail, Cloth);
	Attach(Emblem, Cloth);
	AddProp(Cloth, bFaceX ? ERimeAnim::SwayRoll : ERimeAnim::SwayPitch, 1.1f, 2.6f);
}

void ARimeGameMode::AddCrystal(const FVector& Where, const FLinearColor& Color, float Size, float LightRadius)
{
	// Two cones base-to-base, slowly turning and bobbing.
	AStaticMeshActor* Top = AddBlock(Where + FVector(0, 0, Size * 0.8f), FVector(Size, Size, Size * 1.6f), Color, false, ConeMesh, FRotator::ZeroRotator, true);
	AStaticMeshActor* Bottom = AddBlock(Where - FVector(0, 0, Size * 0.5f), FVector(Size, Size, Size), Color, false, ConeMesh, PointDown, true);
	Attach(Bottom, Top);
	AddProp(Top, ERimeAnim::Spin, 1.f, 35.f);
	if (LightRadius > 0.f)
	{
		AddLight(Where, Color, 5000.f, LightRadius, true);
	}
}

void ARimeGameMode::AddMushroom(const FVector& Where, const FLinearColor& Color, float Size)
{
	AddBlock(Where + FVector(0, 0, Size * 0.35f), FVector(Size * 0.22f, Size * 0.22f, Size * 0.7f), FLinearColor(0.85f, 0.9f, 0.8f), false, CylinderMesh);
	AStaticMeshActor* Cap = AddBlock(Where + FVector(0, 0, Size * 0.75f), FVector(Size, Size, Size * 0.5f), Color, false, SphereMesh, FRotator::ZeroRotator, true);
	AddProp(Cap, ERimeAnim::Flame, 0.12f, 0.05f);   // slow pulse
}

void ARimeGameMode::AddIcicles(const FVector& Center, bool bAlongX, float Span, int32 Count)
{
	for (int32 i = 0; i < Count; ++i)
	{
		const float T = Count > 1 ? (float)i / (Count - 1) - 0.5f : 0.f;
		const float Len = FMath::FRandRange(40.f, 95.f);
		const FVector Off = bAlongX ? FVector(T * Span, 0.f, 0.f) : FVector(0.f, T * Span, 0.f);
		AddBlock(Center + Off - FVector(0, 0, Len * 0.5f), FVector(22.f, 22.f, Len), FLinearColor(0.75f, 0.92f, 1.f), false, ConeMesh, PointDown);
	}
}

// ---------------------------------------------------------------- dressing

void ARimeGameMode::BuildDressing()
{
	if (!GetWorld() || !CubeMesh)
	{
		return;
	}
	const float H = RoomHalf;
	const FLinearColor Gold(1.f, 0.74f, 0.18f);
	const FLinearColor Crimson(0.85f, 0.10f, 0.16f);
	const FLinearColor Royal(0.22f, 0.26f, 0.85f);
	const FLinearColor Cold(0.35f, 0.70f, 1.f), Warm(1.f, 0.45f, 0.12f), Sick(0.45f, 1.f, 0.35f), Pale(0.85f, 0.75f, 1.f);

	// --- Coloured floors: every room has its own ground, plus paths that lead to each door ---
	AddBlock(FVector(0.f, -3200.f, 1.f), FVector(2400.f, 2400.f, 2.f), FLinearColor(0.44f, 0.38f, 0.56f), false);
	AddBlock(FVector(0.f, 3200.f, 1.f), FVector(2400.f, 2400.f, 2.f), FLinearColor(0.34f, 0.17f, 0.14f), false);
	AddBlock(FVector(3400.f, 0.f, 1.f), FVector(2800.f, 2800.f, 2.f), FLinearColor(0.20f, 0.36f, 0.24f), false);
	AddBlock(FVector(0.f, 0.f, 1.5f), FVector(1700.f, 1700.f, 3.f), FLinearColor(0.10f, 0.30f, 0.45f), false, CylinderMesh);
	AddBlock(FVector(0.f, 0.f, 2.f), FVector(1400.f, 1400.f, 4.f), FLinearColor(0.42f, 0.55f, 0.70f), false, CylinderMesh);
	AddBlock(FVector(0.f, 0.f, 2.5f), FVector(900.f, 900.f, 5.f), Gold * 0.8f, false, CylinderMesh);
	AddBlock(FVector(0.f, 0.f, 3.f), FVector(840.f, 840.f, 6.f), FLinearColor(0.16f, 0.40f, 0.58f), false, CylinderMesh);
	AddBlock(FVector(0.f, -1380.f, 2.f), FVector(260.f, 1240.f, 4.f), FLinearColor(0.72f, 0.62f, 0.88f), false);
	AddBlock(FVector(0.f, 1380.f, 2.f), FVector(260.f, 1240.f, 4.f), FLinearColor(0.80f, 0.30f, 0.12f), false);
	AddBlock(FVector(1380.f, 0.f, 2.f), FVector(1240.f, 260.f, 4.f), FLinearColor(0.28f, 0.62f, 0.34f), false);

	// --- Nave: braziers, banners, floating crystals, gilded pillars, icicles over the doors ---
	AddBrazier(FVector(-1700.f, -1700.f, 0.f), Cold, 9000.f, 2200.f);
	AddBrazier(FVector(-1700.f, 1700.f, 0.f), Cold, 9000.f, 2200.f);
	AddBrazier(FVector(1700.f, -1700.f, 0.f), Cold, 9000.f, 2200.f);
	AddBrazier(FVector(1700.f, 1700.f, 0.f), Cold, 9000.f, 2200.f);
	const FLinearColor ClothCols[3] = { Crimson, Gold * 0.9f, Royal };
	int32 ClothIx = 0;
	for (float Y : { -1350.f, 0.f, 1350.f })
	{
		AddCloth(FVector(-H + 58.f, Y, 600.f), true, ClothCols[ClothIx++ % 3]);
	}
	for (float Y : { -1500.f, -800.f, 800.f, 1500.f })
	{
		AddCloth(FVector(H - 58.f, Y, 600.f), true, ClothCols[ClothIx++ % 3]);
	}
	for (float X : { -1200.f, 1200.f })
	{
		AddCloth(FVector(X, -H + 58.f, 600.f), false, ClothCols[ClothIx++ % 3]);
		AddCloth(FVector(X, H - 58.f, 600.f), false, ClothCols[ClothIx++ % 3]);
	}
	for (float SX : { -900.f, 900.f })
	{
		for (float SY : { -900.f, 900.f })
		{
			AddBlock(FVector(SX, SY, 110.f), FVector(250.f, 250.f, 36.f), Gold, false);
			AddBlock(FVector(SX, SY, 760.f), FVector(250.f, 250.f, 36.f), Gold, false);
			AddCrystal(FVector(SX, SY, RoomWallH + 190.f), FLinearColor(1.f, 5.f, 8.f), 110.f, 1500.f);
		}
	}
	AddCrystal(FVector(0.f, 0.f, 520.f), FLinearColor(2.f, 6.f, 9.f), 150.f, 1800.f);
	AddIcicles(FVector(0.f, -H, RoomDoorH), true, 420.f, 6);
	AddIcicles(FVector(0.f, H, RoomDoorH), true, 420.f, 6);
	AddIcicles(FVector(H, 0.f, RoomDoorH), false, 420.f, 6);

	// --- Ossuary: bone piles, rune-lit tombs, candles and wandering wisps ---
	AddBrazier(FVector(-1000.f, -4200.f, 0.f), Pale, 9000.f, 2200.f);
	AddBrazier(FVector(1000.f, -4200.f, 0.f), Pale, 9000.f, 2200.f);
	for (float X : { -500.f, 500.f })
	{
		AddBlock(FVector(X, -3200.f, 152.f), FVector(24.f, 440.f, 5.f), FLinearColor(1.f, 7.f, 3.f), false, nullptr, FRotator::ZeroRotator, true);
		for (float Y : { -3460.f, -2940.f })
		{
			AddBlock(FVector(X, Y, 172.f), FVector(12.f, 12.f, 44.f), FLinearColor(0.95f, 0.92f, 0.8f), false, CylinderMesh);
			AStaticMeshActor* Wick = AddBlock(FVector(X, Y, 206.f), FVector(10.f, 10.f, 24.f), FLinearColor(10.f, 6.f, 1.f), false, ConeMesh, FRotator::ZeroRotator, true);
			AddProp(Wick, ERimeAnim::Flame, 1.6f, 0.25f);
		}
	}
	for (float X : { -1020.f, 1020.f })
	{
		for (int32 i = 0; i < 6; ++i)
		{
			const FVector At(X + FMath::FRandRange(-90.f, 90.f), -2300.f + FMath::FRandRange(-120.f, 120.f), 22.f + i * 9.f);
			AddBlock(At, FVector(FMath::FRandRange(38.f, 60.f)), FLinearColor(0.93f, 0.90f, 0.80f), false, SphereMesh);
		}
		AddBlock(FVector(X, -2300.f, 30.f), FVector(14.f, 14.f, 150.f), FLinearColor(0.93f, 0.90f, 0.80f), false, CylinderMesh, FRotator(72.f, 40.f, 0.f));
		AddBlock(FVector(X, -2380.f, 24.f), FVector(12.f, 12.f, 130.f), FLinearColor(0.93f, 0.90f, 0.80f), false, CylinderMesh, FRotator(80.f, -65.f, 0.f));
	}
	for (int32 i = 0; i < 6; ++i)
	{
		const FVector At(FMath::FRandRange(-800.f, 800.f), FMath::FRandRange(-4100.f, -2500.f), FMath::FRandRange(180.f, 420.f));
		AStaticMeshActor* Wisp = AddBlock(At, FVector(30.f), FLinearColor(2.f, 9.f, 5.f), false, SphereMesh, FRotator::ZeroRotator, true);
		AddProp(Wisp, ERimeAnim::Wisp, FMath::FRandRange(0.3f, 0.6f), FMath::FRandRange(180.f, 340.f));
	}
	AddLight(FVector(0.f, -3200.f, 320.f), Sick, 6000.f, 1800.f, true);
	AddCloth(FVector(-600.f, -4400.f + 58.f, 600.f), false, Royal);
	AddCloth(FVector(600.f, -4400.f + 58.f, 600.f), false, Royal);

	// --- Furnace: a live kiln with a glowing mouth, lava channels, chimney sparks, anvil and coal ---
	AddBrazier(FVector(-1000.f, 4200.f, 0.f), Warm, 12000.f, 2400.f);
	AddBrazier(FVector(1000.f, 4200.f, 0.f), Warm, 12000.f, 2400.f);
	AddBlock(FVector(0.f, 3300.f, 650.f), FVector(170.f, 170.f, 520.f), FLinearColor(0.20f, 0.15f, 0.15f), false, CylinderMesh);
	AddBlock(FVector(0.f, 3300.f, 412.f), FVector(440.f, 440.f, 26.f), Gold * 0.7f, false, CylinderMesh);
	AddBlock(FVector(0.f, 3104.f, 130.f), FVector(170.f, 30.f, 170.f), FLinearColor(12.f, 3.5f, 0.3f), false, nullptr, FRotator::ZeroRotator, true);
	AddBlock(FVector(0.f, 3092.f, 100.f), FVector(100.f, 20.f, 100.f), FLinearColor(14.f, 10.f, 3.f), false, nullptr, FRotator::ZeroRotator, true);
	AddLight(FVector(0.f, 3000.f, 200.f), Warm, 16000.f, 2200.f, true);
	for (float X : { -650.f, 650.f })
	{
		AddBlock(FVector(X, 3300.f, 2.5f), FVector(800.f, 70.f, 5.f), FLinearColor(10.f, 2.5f, 0.2f), false, nullptr, FRotator::ZeroRotator, true);
		AddBlock(FVector(X * 1.6f, 3700.f, 2.5f), FVector(70.f, 800.f, 5.f), FLinearColor(10.f, 2.5f, 0.2f), false, nullptr, FRotator::ZeroRotator, true);
	}
	{
		FRimeEmitter E;
		E.Loc = FVector(0.f, 3300.f, 930.f);
		E.Color = FLinearColor(10.f, 3.f, 0.3f);
		E.Rate = 7.f;
		E.Size = 20.f;
		E.Rise = 320.f;
		Emitters.Add(E);
	}
	AddBlock(FVector(-520.f, 2700.f, 28.f), FVector(70.f, 50.f, 56.f), FLinearColor(0.22f, 0.22f, 0.28f), true);
	AddBlock(FVector(-520.f, 2700.f, 72.f), FVector(130.f, 56.f, 32.f), FLinearColor(0.30f, 0.30f, 0.38f), false);
	for (int32 i = 0; i < 8; ++i)
	{
		const FVector At(720.f + FMath::FRandRange(-110.f, 110.f), 2650.f + FMath::FRandRange(-110.f, 110.f), 20.f + (i % 3) * 16.f);
		const bool bHot = (i % 3 == 0);
		AddBlock(At, FVector(FMath::FRandRange(44.f, 70.f)), bHot ? FLinearColor(9.f, 2.f, 0.2f) : FLinearColor(0.08f, 0.07f, 0.08f), false, SphereMesh, FRotator::ZeroRotator, bHot);
	}
	AddBlock(FVector(0.f, 4330.f, 620.f), FVector(46.f, 46.f, 2300.f), FLinearColor(0.80f, 0.45f, 0.20f), false, CylinderMesh, FRotator(90.f, 0.f, 0.f));
	AddBlock(FVector(0.f, 4330.f, 500.f), FVector(30.f, 30.f, 2300.f), FLinearColor(0.55f, 0.30f, 0.15f), false, CylinderMesh, FRotator(90.f, 0.f, 0.f));
	AddCloth(FVector(-1200.f + 58.f, 3200.f, 600.f), true, Crimson);
	AddCloth(FVector(1200.f - 58.f, 3200.f, 600.f), true, Crimson);

	// --- Bellcourt: a great bell that sways on its beam, glowing mushrooms, moss, the Rime Forge ---
	AddBrazier(FVector(4600.f, -1200.f, 0.f), Sick, 9000.f, 2200.f);
	AddBrazier(FVector(4600.f, 1200.f, 0.f), Sick, 9000.f, 2200.f);
	const FLinearColor Bronze(0.85f, 0.55f, 0.20f);
	AddBlock(FVector(3300.f, 0.f, RoomWallH - 30.f), FVector(170.f, 1780.f, 90.f), FLinearColor(0.42f, 0.26f, 0.12f), false);
	{
		AStaticMeshActor* Hanger = AddBlock(FVector(3300.f, 0.f, 790.f), FVector(16.f, 16.f, 160.f), FLinearColor(0.5f, 0.42f, 0.3f), false, CylinderMesh);
		AStaticMeshActor* Body = AddBlock(FVector(3300.f, 0.f, 600.f), FVector(270.f, 270.f, 230.f), Bronze, false, CylinderMesh);
		AStaticMeshActor* Crown = AddBlock(FVector(3300.f, 0.f, 715.f), FVector(270.f, 270.f, 170.f), Bronze, false, SphereMesh);
		AStaticMeshActor* Lip = AddBlock(FVector(3300.f, 0.f, 482.f), FVector(340.f, 340.f, 40.f), Bronze * 0.8f, false, CylinderMesh);
		AStaticMeshActor* Clapper = AddBlock(FVector(3300.f, 0.f, 440.f), FVector(64.f), Gold * 4.f, false, SphereMesh, FRotator::ZeroRotator, true);
		Attach(Body, Hanger);
		Attach(Crown, Hanger);
		Attach(Lip, Hanger);
		Attach(Clapper, Hanger);
		AddProp(Hanger, ERimeAnim::SwayRoll, 0.9f, 4.f);
	}
	for (int32 i = 0; i < 14; ++i)
	{
		const bool bLeft = (i % 2 == 0);
		const FVector At(FMath::FRandRange(2300.f, 4600.f), (bLeft ? -1.f : 1.f) * FMath::FRandRange(950.f, 1300.f), 0.f);
		AddMushroom(At, (i % 3 == 0) ? FLinearColor(6.f, 1.5f, 7.f) : FLinearColor(1.f, 7.f, 4.f), FMath::FRandRange(40.f, 110.f));
	}
	for (int32 i = 0; i < 7; ++i)
	{
		const FVector At(FMath::FRandRange(2300.f, 4600.f), FMath::FRandRange(-1200.f, 1200.f), 2.5f);
		const float D = FMath::FRandRange(160.f, 380.f);
		AddBlock(At, FVector(D, D * FMath::FRandRange(0.6f, 1.f), 3.f), FLinearColor(0.30f, 0.62f, 0.22f), false, CylinderMesh);
	}
	AddLight(FVector(2700.f, -1100.f, 160.f), Sick, 4000.f, 1200.f, true);
	AddLight(FVector(2700.f, 1100.f, 160.f), FLinearColor(0.8f, 0.3f, 1.f), 4000.f, 1200.f, true);
	{
		// The Forge: plinth, a turning rune ring and a column of sparks.
		AddBlock(FVector(4300.f, 0.f, 8.f), FVector(420.f, 520.f, 16.f), FLinearColor(0.18f, 0.20f, 0.30f), false);
		AStaticMeshActor* Ring = AddBlock(FVector(4300.f, 0.f, 330.f), FVector(300.f, 300.f, 8.f), FLinearColor(2.f, 7.f, 10.f), false, CylinderMesh, FRotator(12.f, 0.f, 0.f), true);
		AddProp(Ring, ERimeAnim::Spin, 1.f, 60.f);
		AddLight(FVector(4300.f, 0.f, 320.f), Cold, 9000.f, 1500.f, true);
		FRimeEmitter E;
		E.Loc = FVector(4300.f, 0.f, 240.f);
		E.Color = FLinearColor(2.f, 7.f, 10.f);
		E.Rate = 4.f;
		E.Size = 10.f;
		E.Rise = 220.f;
		Emitters.Add(E);
	}

	// --- A turning marker above everything you can buy ---
	const FVector Markers[5] = { FVector(-H + 110.f, -600.f, 300.f), FVector(0.f, -4400.f + 110.f, 300.f), FVector(0.f, 4400.f - 110.f, 300.f), FVector(4800.f - 110.f, -700.f, 300.f), FVector(-H + 110.f, 600.f, 220.f) };
	const FLinearColor MarkerCols[5] = { RimeWeapon(1).Color, RimeWeapon(2).Color, RimeWeapon(3).Color, RimeWeapon(4).Color, Gold };
	for (int32 i = 0; i < 5; ++i)
	{
		AStaticMeshActor* Marker = AddBlock(Markers[i], FVector(34.f, 34.f, 54.f), MarkerCols[i] * 5.f, false, ConeMesh, PointDown, true);
		AddProp(Marker, ERimeAnim::Spin, 1.f, 90.f);
	}

	// --- The crevasse: glacier cliffs, snowcaps and ice spires framing the sky ---
	const FLinearColor Glacier(0.42f, 0.70f, 0.88f), Deep(0.20f, 0.42f, 0.62f);
	AddBlock(FVector(-3900.f, 0.f, 1700.f), FVector(2600.f, 11500.f, 4400.f), Glacier, false, nullptr, FRotator(0.f, 3.f, 5.f));
	AddBlock(FVector(7000.f, 0.f, 1900.f), FVector(2800.f, 11500.f, 4800.f), Glacier, false, nullptr, FRotator(0.f, -2.f, -4.f));
	AddBlock(FVector(1500.f, -6500.f, 1800.f), FVector(11500.f, 2800.f, 4600.f), Glacier, false, nullptr, FRotator(4.f, 2.f, 0.f));
	AddBlock(FVector(1500.f, 6500.f, 1600.f), FVector(11500.f, 2800.f, 4200.f), Glacier, false, nullptr, FRotator(-5.f, -3.f, 0.f));
	AddBlock(FVector(-3300.f, 0.f, 700.f), FVector(1800.f, 11000.f, 1900.f), Deep, false);
	AddBlock(FVector(6300.f, 0.f, 700.f), FVector(1800.f, 11000.f, 1900.f), Deep, false);
	AddBlock(FVector(1500.f, -5800.f, 700.f), FVector(11000.f, 1800.f, 1900.f), Deep, false);
	AddBlock(FVector(1500.f, 5800.f, 700.f), FVector(11000.f, 1800.f, 1900.f), Deep, false);
	AddBlock(FVector(-3900.f, 0.f, 3950.f), FVector(2900.f, 11800.f, 260.f), FLinearColor(0.94f, 0.97f, 1.00f), false, nullptr, FRotator(0.f, 3.f, 5.f));
	AddBlock(FVector(7000.f, 0.f, 4350.f), FVector(3100.f, 11800.f, 260.f), FLinearColor(0.94f, 0.97f, 1.00f), false, nullptr, FRotator(0.f, -2.f, -4.f));
	AddBlock(FVector(1500.f, -6500.f, 4150.f), FVector(11800.f, 3100.f, 260.f), FLinearColor(0.94f, 0.97f, 1.00f), false, nullptr, FRotator(4.f, 2.f, 0.f));
	AddBlock(FVector(1500.f, 6500.f, 3750.f), FVector(11800.f, 3100.f, 260.f), FLinearColor(0.94f, 0.97f, 1.00f), false, nullptr, FRotator(-5.f, -3.f, 0.f));
	for (int32 i = 0; i < 14; ++i)
	{
		const float Ang = i * (360.f / 14.f) + FMath::FRandRange(-8.f, 8.f);
		const FVector Dir = FVector(1.f, 0.f, 0.f).RotateAngleAxis(Ang, FVector::UpVector);
		const float Tall = FMath::FRandRange(3200.f, 6500.f);
		const float Wide = FMath::FRandRange(1100.f, 2200.f);
		const FVector At = FVector(1500.f, 0.f, 0.f) + Dir * FMath::FRandRange(8200.f, 10500.f) + FVector(0.f, 0.f, Tall * 0.5f + 1500.f);
		AddBlock(At, FVector(Wide, Wide, Tall), (i % 2 == 0) ? FLinearColor(0.62f, 0.85f, 0.98f) : FLinearColor(0.50f, 0.72f, 0.95f), false, ConeMesh,
			FRotator(FMath::FRandRange(-8.f, 8.f), 0.f, FMath::FRandRange(-8.f, 8.f)));
	}

	// --- Snow: a small pool of flakes that follows the player around ---
	for (int32 i = 0; i < 70; ++i)
	{
		const FVector At(FMath::FRandRange(-1500.f, 1500.f), FMath::FRandRange(-1500.f, 1500.f), FMath::FRandRange(0.f, 1300.f));
		if (AStaticMeshActor* Flake = AddBlock(At, FVector(FMath::FRandRange(4.f, 8.f)), FLinearColor(3.f, 3.2f, 3.6f), false, nullptr, FRotator::ZeroRotator, true))
		{
			SnowFlakes.Add(Flake);
		}
	}
}

// ---------------------------------------------------------------- sky

void ARimeGameMode::BuildSky()
{
	UWorld* World = GetWorld();
	if (!World || !CubeMesh)
	{
		return;
	}

	// Physically-based sky, lit by a sun and a moon that the cycle rotates.
	World->SpawnActor<ASkyAtmosphere>(ASkyAtmosphere::StaticClass(), FTransform());

	SunActor = World->SpawnActor<ADirectionalLight>(ADirectionalLight::StaticClass(), FTransform(FRotator(-30.f, 35.f, 0.f)));
	if (SunActor)
	{
		SunActor->GetLightComponent()->SetMobility(EComponentMobility::Movable);
		if (UDirectionalLightComponent* DL = Cast<UDirectionalLightComponent>(SunActor->GetLightComponent()))
		{
			DL->SetAtmosphereSunLight(true);
			DL->SetAtmosphereSunLightIndex(0);
		}
	}
	MoonActor = World->SpawnActor<ADirectionalLight>(ADirectionalLight::StaticClass(), FTransform(FRotator(30.f, 35.f, 0.f)));
	if (MoonActor)
	{
		MoonActor->GetLightComponent()->SetMobility(EComponentMobility::Movable);
		MoonActor->GetLightComponent()->SetLightColor(FLinearColor(0.50f, 0.62f, 1.00f));
		MoonActor->GetLightComponent()->SetCastShadows(false);
		MoonActor->GetLightComponent()->SetIntensity(0.f);
	}
	if (ASkyLight* Sky = World->SpawnActor<ASkyLight>(ASkyLight::StaticClass(), FTransform()))
	{
		if (USkyLightComponent* SL = Sky->GetLightComponent())
		{
			SL->SetMobility(EComponentMobility::Movable);
			SL->bRealTimeCapture = true;      // ambient light follows the sky through the day
			SL->SetIntensity(1.3f);
			SL->MarkRenderStateDirty();
		}
	}
	if (AExponentialHeightFog* Fog = World->SpawnActor<AExponentialHeightFog>(AExponentialHeightFog::StaticClass(), FTransform(FVector(0.f, 0.f, 100.f))))
	{
		FogComp = Fog->GetComponent();
		FogComp->SetMobility(EComponentMobility::Movable);
		FogComp->SetFogDensity(0.012f);
		FogComp->SetFogMaxOpacity(0.6f);
		FogComp->SetStartDistance(500.f);
		FogComp->SetFogCutoffDistance(20000.f);     // keep the sky objects clear of fog
	}

	// Punchy grade for the cartoon look, plus ink outlines when the generated material is available.
	if (APostProcessVolume* PPV = World->SpawnActor<APostProcessVolume>(APostProcessVolume::StaticClass(), FTransform()))
	{
		PPV->bUnbound = true;
		FPostProcessSettings& PS = PPV->Settings;
		PS.bOverride_ColorSaturation = true;
		PS.ColorSaturation = FVector4(1.3f, 1.3f, 1.3f, 1.f);
		PS.bOverride_ColorContrast = true;
		PS.ColorContrast = FVector4(1.12f, 1.12f, 1.12f, 1.f);
		PS.bOverride_BloomIntensity = true;
		PS.BloomIntensity = 1.1f;
		PS.bOverride_VignetteIntensity = true;
		PS.VignetteIntensity = 0.45f;
		if (ToonMaterial)
		{
			PS.WeightedBlendables.Array.Add(FWeightedBlendable(1.f, ToonMaterial));
		}
	}

	// Everything "painted on the sky" hangs off one invisible root that follows the player.
	SkyRoot = AddBlock(FVector::ZeroVector, FVector(100.f), FLinearColor::Black, false);
	if (!SkyRoot)
	{
		return;
	}
	SkyRoot->GetStaticMeshComponent()->SetVisibility(false);

	if (GlowMaterial)
	{
		StarField = NewObject<UInstancedStaticMeshComponent>(SkyRoot);
		StarField->SetMobility(EComponentMobility::Movable);
		StarField->SetStaticMesh(SphereMesh);
		StarField->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		StarField->SetCastShadow(false);
		StarField->SetupAttachment(SkyRoot->GetRootComponent());
		StarField->RegisterComponent();
		StarMaterial = UMaterialInstanceDynamic::Create(GlowMaterial, this);
		StarField->SetMaterial(0, StarMaterial);
		for (int32 i = 0; i < 340; ++i)
		{
			const float Sc = (i % 17 == 0) ? FMath::FRandRange(4.f, 6.f) : FMath::FRandRange(1.4f, 3.2f);
			StarField->AddInstance(FTransform(FRotator::ZeroRotator, FMath::VRand() * (SkyDistance + 6000.f), FVector(Sc)));
		}
	}

	// A ringed planet and a small blue companion, fixed among the stars.
	{
		const FVector At = FVector(0.45f, 0.55f, 0.70f).GetSafeNormal() * SkyDistance;
		AStaticMeshActor* Planet = AddBlock(At, FVector(8500.f), FLinearColor(0.95f, 0.50f, 0.62f), false, SphereMesh);
		AStaticMeshActor* Band = AddBlock(At, FVector(8560.f, 8560.f, 1500.f), FLinearColor(0.98f, 0.78f, 0.55f), false, SphereMesh, FRotator(18.f, 0.f, 24.f));
		AStaticMeshActor* Ring = AddBlock(At, FVector(17500.f, 17500.f, 70.f), FLinearColor(1.f, 0.88f, 0.60f), false, CylinderMesh, FRotator(18.f, 0.f, 24.f));
		Attach(Band, Planet);
		Attach(Ring, Planet);
		Attach(Planet, SkyRoot);
		AStaticMeshActor* Companion = AddBlock(FVector(-0.6f, 0.3f, 0.55f).GetSafeNormal() * SkyDistance, FVector(2600.f), FLinearColor(0.45f, 0.75f, 1.f), false, SphereMesh);
		Attach(Companion, SkyRoot);
	}

	// The moon rides opposite the sun.
	MoonBody = AddBlock(FVector(0.f, 0.f, SkyDistance), FVector(5600.f), FLinearColor(2.6f, 2.8f, 3.2f), false, SphereMesh, FRotator::ZeroRotator, true);
	if (MoonBody)
	{
		const FVector Craters[4] = { FVector(0.3f, 0.2f, -0.9f), FVector(-0.4f, 0.1f, -0.85f), FVector(0.05f, -0.45f, -0.88f), FVector(-0.1f, 0.5f, -0.8f) };
		const float CraterSize[4] = { 1500.f, 1000.f, 1200.f, 700.f };
		for (int32 i = 0; i < 4; ++i)
		{
			AStaticMeshActor* Crater = AddBlock(MoonBody->GetActorLocation() + Craters[i].GetSafeNormal() * 2500.f, FVector(CraterSize[i]), FLinearColor(1.6f, 1.75f, 2.2f), false, SphereMesh, FRotator::ZeroRotator, true);
			Attach(Crater, MoonBody);
		}
	}

	// Chunky cartoon clouds drifting across the gap, lit by whatever the sky is doing.
	for (int32 c = 0; c < 9; ++c)
	{
		const FVector At(FMath::FRandRange(-9000.f, 12000.f), FMath::FRandRange(-26000.f, 26000.f), FMath::FRandRange(6500.f, 9500.f));
		const float Big = FMath::FRandRange(1800.f, 3200.f);
		AStaticMeshActor* Puff = AddBlock(At, FVector(Big * 1.6f, Big * 2.2f, Big * 0.7f), FLinearColor(1.f, 1.f, 1.f), false, SphereMesh);
		for (int32 k = 0; k < 4; ++k)
		{
			const FVector Off(FMath::FRandRange(-0.5f, 0.5f) * Big, FMath::FRandRange(-1.1f, 1.1f) * Big, FMath::FRandRange(0.f, 0.35f) * Big);
			const float Sub = Big * FMath::FRandRange(0.6f, 1.1f);
			Attach(AddBlock(At + Off, FVector(Sub * 1.3f, Sub * 1.5f, Sub * 0.75f), FLinearColor(1.f, 1.f, 1.f), false, SphereMesh), Puff);
		}
		AddProp(Puff, ERimeAnim::Drift, 1.f, FMath::FRandRange(120.f, 260.f));
	}

	// Skimmers: little birds wheeling over the crevasse.
	for (int32 b = 0; b < 6; ++b)
	{
		const FVector At(1500.f + FMath::FRandRange(-1500.f, 1500.f), FMath::FRandRange(-1500.f, 1500.f), FMath::FRandRange(2000.f, 3600.f));
		const FLinearColor Feather = (b % 2 == 0) ? FLinearColor(0.95f, 0.95f, 1.f) : FLinearColor(0.15f, 0.15f, 0.25f);
		AStaticMeshActor* Bird = AddBlock(At, FVector(70.f, 16.f, 12.f), Feather, false);
		AStaticMeshActor* WingL = AddBlock(At + FVector(0.f, -48.f, 0.f), FVector(30.f, 90.f, 4.f), Feather, false);
		AStaticMeshActor* WingR = AddBlock(At + FVector(0.f, 48.f, 0.f), FVector(30.f, 90.f, 4.f), Feather, false);
		Attach(WingL, Bird);
		Attach(WingR, Bird);
		AddProp(Bird, ERimeAnim::Orbit, FMath::FRandRange(0.18f, 0.32f) * (b % 2 == 0 ? 1.f : -1.f), FMath::FRandRange(1600.f, 3200.f));
		AddProp(WingL, ERimeAnim::Flap, 9.f, 38.f);
		AddProp(WingR, ERimeAnim::Flap, 9.f, -38.f);
	}

	UpdateSky(0.f);
}

FString ARimeGameMode::GetClockText() const
{
	const float Elev = FMath::Sin(DayTime * 2.f * UE_PI);
	if (Elev > 0.35f) return TEXT("Day");
	if (Elev < -0.2f) return TEXT("Night");
	return (DayTime < 0.25f || DayTime > 0.75f) ? TEXT("Dawn") : TEXT("Dusk");
}

void ARimeGameMode::UpdateSky(float DeltaSeconds)
{
	DayTime = FMath::Fmod(DayTime + DeltaSeconds / DayLengthSeconds, 1.f);
	const float Ang = DayTime * 360.f;                                   // 0 sunrise, 90 noon, 180 sunset
	const float Elev = FMath::Sin(FMath::DegreesToRadians(Ang));
	const float Day = FMath::SmoothStep(-0.08f, 0.22f, Elev);
	const float Night = 1.f - FMath::SmoothStep(-0.28f, 0.02f, Elev);
	const float Glow = 1.f - FMath::SmoothStep(0.f, 0.45f, FMath::Abs(Elev));   // strongest at dawn and dusk

	if (SunActor)
	{
		SunActor->SetActorRotation(FRotator(-Ang, 35.f, 0.f));
		SunActor->GetLightComponent()->SetIntensity(7.f * Day);
		SunActor->GetLightComponent()->SetLightColor(FMath::Lerp(FLinearColor(1.f, 0.96f, 0.88f), FLinearColor(1.f, 0.52f, 0.22f), Glow));
	}
	if (MoonActor)
	{
		MoonActor->SetActorRotation(FRotator(-(Ang + 180.f), 35.f, 0.f));
		MoonActor->GetLightComponent()->SetIntensity(1.1f * Night);
	}
	if (FogComp)
	{
		FLinearColor FogCol = FMath::Lerp(FLinearColor(0.02f, 0.04f, 0.10f), FLinearColor(0.38f, 0.55f, 0.72f), Day);
		FogCol = FMath::Lerp(FogCol, FLinearColor(0.75f, 0.38f, 0.30f), Glow * Day * 0.6f);
		FogComp->SetFogInscatteringColor(FogCol);
	}

	const FVector Eye = ViewLocation();
	if (SkyRoot)
	{
		SkyRoot->SetActorLocationAndRotation(Eye, FRotator(Ang * 0.5f, 0.f, 22.f));     // the stars wheel slowly overhead
	}
	if (StarField)
	{
		StarField->SetVisibility(Night > 0.03f);
		if (StarMaterial)
		{
			StarMaterial->SetVectorParameterValue(TEXT("Color"), FLinearColor(5.f, 5.5f, 7.f) * Night);
		}
	}
	if (MoonBody && MoonActor)
	{
		const FVector ToMoon = -MoonActor->GetActorForwardVector();
		// Craters sit on the moon's underside, so point its Z axis away from the viewer.
		MoonBody->SetActorLocationAndRotation(Eye + ToMoon * (SkyDistance - 4000.f), FRotationMatrix::MakeFromZ(ToMoon).Rotator());
	}
}

// ---------------------------------------------------------------- props, particles, snow

void ARimeGameMode::UpdateProps(float DeltaSeconds)
{
	for (const FRimeAnimProp& P : AnimProps)
	{
		AActor* A = P.Actor.Get();
		if (!A)
		{
			continue;
		}
		const float T = WorldTime * P.Rate + P.Phase;
		switch (P.Anim)
		{
		case ERimeAnim::Bob:
			A->SetActorLocation(P.BaseLoc + FVector(0.f, 0.f, FMath::Sin(T) * P.Amp));
			break;
		case ERimeAnim::Spin:
			A->SetActorLocationAndRotation(P.BaseLoc + FVector(0.f, 0.f, FMath::Sin(T * 0.8f) * 14.f), P.BaseRot + FRotator(0.f, WorldTime * P.Amp, 0.f));
			break;
		case ERimeAnim::SwayPitch:
			A->SetActorRotation(P.BaseRot + FRotator(FMath::Sin(T) * P.Amp, 0.f, 0.f));
			break;
		case ERimeAnim::SwayRoll:
			A->SetActorRotation(P.BaseRot + FRotator(0.f, 0.f, FMath::Sin(T) * P.Amp));
			break;
		case ERimeAnim::Wisp:
			A->SetActorLocation(P.BaseLoc + FVector(FMath::Sin(T) * P.Amp, FMath::Sin(T * 0.7f + 1.f) * P.Amp, FMath::Sin(T * 1.3f) * 50.f));
			break;
		case ERimeAnim::Orbit:
			A->SetActorLocationAndRotation(P.BaseLoc + FVector(FMath::Cos(T) * P.Amp, FMath::Sin(T) * P.Amp, FMath::Sin(T * 3.f) * 80.f),
				FRotator(0.f, FMath::RadiansToDegrees(T) + (P.Rate >= 0.f ? 90.f : -90.f), 0.f));
			break;
		case ERimeAnim::Drift:
		{
			FVector L = P.BaseLoc;
			L.Y = FMath::Fmod(P.BaseLoc.Y + WorldTime * P.Amp + 30000.f, 60000.f) - 30000.f;
			A->SetActorLocation(L);
			break;
		}
		case ERimeAnim::Flame:
			A->SetActorScale3D(P.BaseScale * FVector(1.f + FMath::Sin(T * 9.f) * P.Amp * 0.5f, 1.f + FMath::Sin(T * 9.f) * P.Amp * 0.5f,
				1.f + FMath::Sin(T * 13.f) * P.Amp + FMath::Sin(T * 7.3f) * P.Amp * 0.7f));
			break;
		case ERimeAnim::Flap:
			A->SetActorRelativeRotation(FRotator(0.f, 0.f, FMath::Sin(T) * P.Amp));
			break;
		}
	}

	for (const FRimeFlicker& F : Flickers)
	{
		if (UPointLightComponent* L = F.Lamp.Get())
		{
			const float T = WorldTime + F.Phase;
			L->SetIntensity(F.Base * (0.82f + 0.12f * FMath::Sin(T * 11.f) + 0.08f * FMath::Sin(T * 23.7f)));
		}
	}

	const FVector Eye = ViewLocation();
	for (FRimeEmitter& E : Emitters)
	{
		if (FVector::DistSquared(E.Loc, Eye) > FMath::Square(4500.f))
		{
			continue;
		}
		E.Acc += E.Rate * DeltaSeconds;
		while (E.Acc >= 1.f)
		{
			E.Acc -= 1.f;
			const FVector Jitter(FMath::FRandRange(-22.f, 22.f), FMath::FRandRange(-22.f, 22.f), 0.f);
			const FVector Push(FMath::FRandRange(-40.f, 40.f), FMath::FRandRange(-40.f, 40.f), E.Rise * FMath::FRandRange(0.7f, 1.3f));
			if (ARimeFX* FX = ARimeFX::Emit(this, E.Loc + Jitter, CubeMesh, E.Color, FVector(E.Size), FVector(1.f), FMath::FRandRange(1.1f, 2.f), Push))
			{
				FX->SpinRate = FRotator(200.f, 140.f, 90.f);
			}
		}
	}

	// Snow drifts down on a light breeze and wraps around the player.
	for (AStaticMeshActor* Flake : SnowFlakes)
	{
		if (!Flake)
		{
			continue;
		}
		FVector L = Flake->GetActorLocation();
		L += FVector(35.f + 25.f * FMath::Sin(WorldTime * 0.6f + L.Z * 0.01f), 20.f * FMath::Cos(WorldTime * 0.5f + L.X * 0.01f), -120.f) * DeltaSeconds;
		if (L.Z < 0.f)
		{
			L = FVector(Eye.X + FMath::FRandRange(-1500.f, 1500.f), Eye.Y + FMath::FRandRange(-1500.f, 1500.f), FMath::FRandRange(900.f, 1300.f));
		}
		if (FMath::Abs(L.X - Eye.X) > 1600.f)
		{
			L.X = Eye.X - FMath::Sign(L.X - Eye.X) * 1500.f;
		}
		if (FMath::Abs(L.Y - Eye.Y) > 1600.f)
		{
			L.Y = Eye.Y - FMath::Sign(L.Y - Eye.Y) * 1500.f;
		}
		Flake->SetActorLocation(L);
	}
}

void ARimeGameMode::Burst(const FVector& Where, const FLinearColor& Color, int32 Count, float Speed, float Size, float Life, float Fall, bool bGlow)
{
	for (int32 i = 0; i < Count; ++i)
	{
		FVector V = FMath::VRand();
		V.Z = FMath::Abs(V.Z) * 0.8f + 0.2f;
		V *= Speed * FMath::FRandRange(0.35f, 1.f);
		if (ARimeFX* FX = ARimeFX::Emit(this, Where, CubeMesh, Color, FVector(Size * FMath::FRandRange(0.6f, 1.3f)), FVector(1.f), Life * FMath::FRandRange(0.6f, 1.2f), V, Fall, bGlow))
		{
			FX->SpinRate = FRotator(FMath::FRandRange(-500.f, 500.f), FMath::FRandRange(-500.f, 500.f), FMath::FRandRange(-500.f, 500.f));
		}
	}
}

// ---------------------------------------------------------------- audio

void ARimeGameMode::PlaySfx(ERimeSfx Id, float Volume, float Pitch)
{
	const int32 Ix = (int32)Id;
	if (Volume <= 0.02f || !GetWorld())
	{
		return;
	}
	// A real sound asset, if one was assigned, wins over the synthesised one.
	if (SoundOverrides.IsValidIndex(Ix) && SoundOverrides[Ix])
	{
		UGameplayStatics::PlaySound2D(this, SoundOverrides[Ix], Volume, Pitch);
		return;
	}
	if (!SfxPcm.IsValidIndex(Ix) || SfxPcm[Ix].Num() == 0 || LiveSounds.Num() > 28)
	{
		return;
	}
	if (WorldTime - SfxLastPlayed[Ix] < 0.04f)
	{
		return;      // the same sound twice in one instant just gets louder and harsher
	}
	SfxLastPlayed[Ix] = WorldTime;

	// Procedural waves are consumed as they play, so each play gets a fresh one.
	USoundWaveProcedural* Wv = NewObject<USoundWaveProcedural>(this);
	Wv->SetSampleRate(RimeSampleRate);
	Wv->NumChannels = 1;
	Wv->Duration = SfxDuration[Ix];
	Wv->bLooping = false;
	Wv->QueueAudio(SfxPcm[Ix].GetData(), SfxPcm[Ix].Num());
	if (UAudioComponent* AC = UGameplayStatics::SpawnSound2D(this, Wv, Volume, Pitch))
	{
		FRimeLiveSound LS;
		LS.Comp = AC;
		LS.TimeLeft = SfxDuration[Ix] / FMath::Max(Pitch, 0.1f) + 0.15f;
		LiveSounds.Add(LS);
	}
}

void ARimeGameMode::PlaySfxAt(ERimeSfx Id, const FVector& Where, float Volume, float Pitch)
{
	// Cheap distance falloff instead of full spatialisation.
	const float Dist = FVector::Dist(Where, ViewLocation());
	const float Near = 1.f - FMath::Clamp(Dist / 4000.f, 0.f, 1.f);
	PlaySfx(Id, Volume * Near * Near, Pitch);
}

void ARimeGameMode::UpdateAudio(float DeltaSeconds)
{
	// A procedural wave never ends on its own, so stop each one when its samples run out.
	for (int32 i = LiveSounds.Num() - 1; i >= 0; --i)
	{
		LiveSounds[i].TimeLeft -= DeltaSeconds;
		if (LiveSounds[i].TimeLeft <= 0.f)
		{
			if (UAudioComponent* AC = LiveSounds[i].Comp.Get())
			{
				AC->Stop();
			}
			LiveSounds.RemoveAtSwap(i);
		}
	}

	// Wind bed: 8-second clips with faded ends, overlapped so there is no gap.
	WindTimer -= DeltaSeconds;
	if (WindTimer <= 0.f)
	{
		WindTimer = 7.f;
		PlaySfx(ERimeSfx::Wind, 0.35f, FMath::FRandRange(0.9f, 1.1f));
	}
}
