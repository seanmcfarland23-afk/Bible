// First-person weapon models and their animation. Everything here is cosmetic:
// gameplay timing lives in RimePlayer.cpp and this file only reads it.
// Camera space: X forward, Y right, Z up.

#include "RimePlayer.h"
#include "RimeGameMode.h"

#include "Camera/CameraComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"

USceneComponent* ARimePlayer::ViewNode(USceneComponent* Parent, const FVector& Loc, const FRotator& Rot)
{
	USceneComponent* N = NewObject<USceneComponent>(this);
	N->SetupAttachment(Parent);
	N->SetRelativeLocationAndRotation(Loc, Rot);
	N->RegisterComponent();
	return N;
}

UStaticMeshComponent* ARimePlayer::ViewPart(USceneComponent* Parent, UStaticMesh* InMesh, const FVector& Loc, const FRotator& Rot, const FVector& Size, const FLinearColor& Color, bool bGlow)
{
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this);
	C->SetMobility(EComponentMobility::Movable);
	C->SetStaticMesh(InMesh);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C->SetCastShadow(false);
	C->SetupAttachment(Parent);
	C->SetRelativeLocationAndRotation(Loc, Rot);
	C->SetRelativeScale3D(Size / 100.f);
	C->RegisterComponent();
	if (bGlow)
	{
		GameMode->TintGlow(C, Color);
	}
	else
	{
		GameMode->Tint(C, Color);
	}
	return C;
}

void ARimePlayer::BuildViewModels()
{
	UStaticMesh* Cube = GameMode->CubeMesh;
	UStaticMesh* Ball = GameMode->SphereMesh;
	UStaticMesh* Cone = GameMode->ConeMesh;
	UStaticMesh* Cyl = GameMode->CylinderMesh;
	const FRotator None = FRotator::ZeroRotator;
	const FRotator AlongX(90.f, 0.f, 0.f);     // lays a Z-axis cylinder along X
	const FRotator TipX(-90.f, 0.f, 0.f);      // points a cone's apex down +X
	const FLinearColor Skin(0.90f, 0.62f, 0.45f);
	const FLinearColor Leather(0.36f, 0.20f, 0.11f);
	const FLinearColor Wood(0.55f, 0.34f, 0.15f);
	const FLinearColor Steel(0.78f, 0.84f, 0.95f);
	const FLinearColor Gold(1.00f, 0.74f, 0.18f);
	const FLinearColor Cord(0.95f, 0.95f, 0.85f);

	// --- 0: dagger ---
	{
		USceneComponent* R = ViewNode(ViewRoot, FVector::ZeroVector);
		WeaponRoots[0] = R;
		ViewPart(R, Ball, FVector(-2.f, 0, -3.f), None, FVector(10.f), Skin);
		ViewPart(R, Cyl, FVector(0, 0, 0), AlongX, FVector(4.f, 4.f, 13.f), Leather);
		ViewPart(R, Ball, FVector(-8.f, 0, 0), None, FVector(5.5f), Gold);
		ViewPart(R, Cube, FVector(8.f, 0, 0), None, FVector(2.5f, 11.f, 3.5f), Gold);
		ViewPart(R, Cube, FVector(21.f, 0, 0), None, FVector(24.f, 1.2f, 5.f), Steel);
		ViewPart(R, Cone, FVector(36.f, 0, 0), TipX, FVector(5.f, 1.2f, 7.f), Steel);
	}

	// --- 1: bow (held in the left hand; the right hand draws) ---
	{
		const FLinearColor Limb = RimeWeapon(1).Color * 0.8f;
		USceneComponent* R = ViewNode(ViewRoot, FVector::ZeroVector);
		WeaponRoots[1] = R;
		ViewPart(R, Cyl, FVector(0, 0, 0), None, FVector(3.6f, 3.6f, 13.f), Leather);
		ViewPart(R, Ball, FVector(-1.5f, 0, -1.f), None, FVector(10.f), Skin);
		for (int32 i = 0; i < 4; ++i)
		{
			BowLimbs[i] = ViewPart(R, Cyl, FVector::ZeroVector, None, FVector(3.f), Limb);
		}
		for (int32 i = 0; i < 2; ++i)
		{
			BowStrings[i] = ViewPart(R, Cyl, FVector::ZeroVector, None, FVector(0.5f), Cord);
		}
		BowArrow = ViewNode(R, FVector::ZeroVector);
		ViewPart(BowArrow, Cyl, FVector(27.f, 0, 0), AlongX, FVector(1.4f, 1.4f, 54.f), Wood);
		ViewPart(BowArrow, Cone, FVector(57.f, 0, 0), TipX, FVector(3.6f, 3.6f, 7.f), Steel);
		ViewPart(BowArrow, Cube, FVector(4.f, 0, 0), None, FVector(9.f, 0.5f, 5.5f), FLinearColor(0.9f, 0.15f, 0.15f));
		ViewPart(BowArrow, Cube, FVector(4.f, 0, 0), None, FVector(9.f, 5.5f, 0.5f), FLinearColor(0.9f, 0.15f, 0.15f));
		BowHand = ViewPart(R, Ball, FVector::ZeroVector, None, FVector(10.f), Skin);
	}

	// --- 2: sword and shield ---
	{
		USceneComponent* R = ViewNode(ViewRoot, FVector::ZeroVector);
		WeaponRoots[2] = R;
		SwordNode = ViewNode(R, FVector::ZeroVector);
		ViewPart(SwordNode, Ball, FVector(-1.f, 0, -3.f), None, FVector(10.f), Skin);
		ViewPart(SwordNode, Cyl, FVector(0, 0, 0), AlongX, FVector(4.5f, 4.5f, 16.f), Leather);
		ViewPart(SwordNode, Ball, FVector(-10.f, 0, 0), None, FVector(6.5f), Gold);
		ViewPart(SwordNode, Cube, FVector(9.f, 0, 0), None, FVector(3.f, 18.f, 3.5f), Gold);
		ViewPart(SwordNode, Cube, FVector(40.f, 0, 0), None, FVector(58.f, 1.4f, 6.5f), Steel);
		ViewPart(SwordNode, Cube, FVector(38.f, 0, 0), None, FVector(46.f, 1.7f, 1.6f), RimeWeapon(2).Color);
		ViewPart(SwordNode, Cone, FVector(73.f, 0, 0), TipX, FVector(6.5f, 1.4f, 9.f), Steel);

		ShieldNode = ViewNode(R, FVector::ZeroVector);
		ViewPart(ShieldNode, Cyl, FVector(0, 0, 0), AlongX, FVector(36.f, 36.f, 3.f), RimeWeapon(2).Color);
		ViewPart(ShieldNode, Cyl, FVector(-1.f, 0, 0), AlongX, FVector(40.f, 40.f, 2.f), Steel);
		ViewPart(ShieldNode, Ball, FVector(3.f, 0, 0), None, FVector(11.f), Gold);
		ViewPart(ShieldNode, Cube, FVector(2.f, 0, 0), None, FVector(0.8f, 4.f, 26.f), Gold);
		ViewPart(ShieldNode, Cube, FVector(2.f, 0, 0), None, FVector(0.8f, 26.f, 4.f), Gold);
		ViewPart(ShieldNode, Ball, FVector(-7.f, 0, 0), None, FVector(10.f), Skin);
	}

	// --- 3: crossbow ---
	{
		USceneComponent* R = ViewNode(ViewRoot, FVector::ZeroVector);
		WeaponRoots[3] = R;
		ViewPart(R, Cube, FVector(0, 0, 0), None, FVector(48.f, 5.f, 6.f), Wood);
		ViewPart(R, Cube, FVector(-23.f, 0, -3.f), None, FVector(10.f, 5.f, 11.f), Leather);
		ViewPart(R, Cube, FVector(6.f, 0, 3.4f), None, FVector(38.f, 2.f, 1.f), Steel);
		ViewPart(R, Cube, FVector(25.f, 0, 2.5f), None, FVector(4.f, 7.f, 5.f), RimeWeapon(3).Color);
		ViewPart(R, Ball, FVector(-12.f, 0, -6.f), None, FVector(10.f), Skin);
		ViewPart(R, Ball, FVector(10.f, 0, -6.f), None, FVector(10.f), Skin);
		for (int32 i = 0; i < 2; ++i)
		{
			XbowProd[i] = ViewPart(R, Cyl, FVector::ZeroVector, None, FVector(2.6f), Steel);
			XbowStrings[i] = ViewPart(R, Cyl, FVector::ZeroVector, None, FVector(0.5f), Cord);
		}
		XbowBolt = ViewNode(R, FVector::ZeroVector);
		ViewPart(XbowBolt, Cyl, FVector(13.f, 0, 0), AlongX, FVector(1.8f, 1.8f, 26.f), Leather);
		ViewPart(XbowBolt, Cone, FVector(29.f, 0, 0), TipX, FVector(4.f, 4.f, 7.f), Steel);
		ViewPart(XbowBolt, Cube, FVector(2.f, 0, 0), None, FVector(6.f, 0.5f, 4.f), Gold);
	}

	// --- 4: fire staff ---
	{
		USceneComponent* R = ViewNode(ViewRoot, FVector::ZeroVector);
		WeaponRoots[4] = R;
		ViewPart(R, Cyl, FVector(20.f, 0, 0), AlongX, FVector(3.6f, 3.6f, 95.f), Leather);
		ViewPart(R, Cyl, FVector(58.f, 0, 0), AlongX, FVector(5.5f, 5.5f, 3.f), Gold);
		ViewPart(R, Cyl, FVector(-10.f, 0, 0), AlongX, FVector(5.f, 5.f, 3.f), Gold);
		ViewPart(R, Ball, FVector(6.f, 0, -2.f), None, FVector(10.f), Skin);
		ViewPart(R, Ball, FVector(-16.f, 0, -2.f), None, FVector(10.f), Skin);
		for (int32 i = 0; i < 3; ++i)
		{
			const float Ang = FMath::DegreesToRadians(i * 120.f + 90.f);
			ViewPart(R, Cone, FVector(67.f, FMath::Cos(Ang) * 7.f, FMath::Sin(Ang) * 7.f), TipX, FVector(3.5f, 3.5f, 16.f), Gold);
		}
		StaffOrb = ViewPart(R, Ball, FVector(73.f, 0, 0), None, FVector(11.f), FLinearColor(9.f, 2.5f, 0.3f), true);
		StaffLight = NewObject<UPointLightComponent>(this);
		StaffLight->SetMobility(EComponentMobility::Movable);
		StaffLight->SetupAttachment(StaffOrb);
		StaffLight->RegisterComponent();
		StaffLight->SetIntensityUnits(ELightUnits::Unitless);
		StaffLight->SetIntensity(1500.f);
		StaffLight->SetAttenuationRadius(600.f);
		StaffLight->SetLightColor(FLinearColor(1.f, 0.5f, 0.15f));
		StaffLight->SetCastShadows(false);
	}
}

void ARimePlayer::RefreshViewModel()
{
	if (Current < 0 || !Slots[Current].IsValid())
	{
		return;
	}
	for (int32 i = 0; i < RimeWeaponCount; ++i)
	{
		if (WeaponRoots[i])
		{
			WeaponRoots[i]->SetVisibility(i == Slots[Current].Def, true);
		}
	}
	if (StaffLight)
	{
		StaffLight->SetVisibility(Slots[Current].Def == 4);
	}
}

// ---------------------------------------------------------------- per-frame animation

void ARimePlayer::AnimateView(float DeltaSeconds)
{
	if (!ViewRoot || !WeaponRoots[0])
	{
		return;
	}
	const float Now = GetWorld()->GetTimeSeconds();
	const bool bGround = !GetCharacterMovement()->IsFalling();
	const float MoveAmt = bGround ? FMath::Clamp(GetVelocity().Size2D() / 600.f, 0.f, 1.5f) : 0.f;

	BobBlend = FMath::FInterpTo(BobBlend, MoveAmt, DeltaSeconds, 8.f);
	BobPhase += DeltaSeconds * (5.f + 6.f * MoveAmt);
	Kick = FMath::FInterpTo(Kick, 0.f, DeltaSeconds, 12.f);
	LandDip = FMath::FInterpTo(LandDip, 0.f, DeltaSeconds, 9.f);
	BlockBlend = FMath::FInterpTo(BlockBlend, bBlocking ? 1.f : 0.f, DeltaSeconds, 20.f);

	// Whole-arm motion: walk bob, look sway, recoil, the dip when swapping, and a float while airborne.
	const float Lower = SwitchTimer / 0.25f;
	const float Air = bGround ? 0.f : FMath::Clamp(GetVelocity().Z / 600.f, -1.f, 1.f);
	const FVector Loc(-Kick, FMath::Cos(BobPhase) * 1.3f * BobBlend,
		-FMath::Abs(FMath::Sin(BobPhase)) * 1.8f * BobBlend - 28.f * Lower + LandDip * 0.6f - Air * 3.f);
	const FRotator Rot(SwayPitch - 35.f * Lower + Kick * 0.6f, SwayYaw, FMath::Cos(BobPhase) * 0.8f * BobBlend);
	ViewRoot->SetRelativeLocationAndRotation(Loc, Rot);

	// Head bob and a little FOV breathing: wider when sprinting, tighter at full draw.
	Camera->SetRelativeLocation(FVector(0.f, 0.f, 68.f + FMath::Sin(BobPhase * 2.f) * 1.4f * BobBlend + LandDip));
	const float TargetFov = 95.f + (MoveAmt > 1.15f ? 7.f : 0.f) - 8.f * Draw;
	Camera->SetFieldOfView(FMath::FInterpTo(Camera->FieldOfView, TargetFov, DeltaSeconds, 8.f));

	switch (Slots[Current].Type())
	{
	case ERimeWeaponType::Dagger: AnimateDagger(Now); break;
	case ERimeWeaponType::Bow: AnimateBow(Now); break;
	case ERimeWeaponType::SwordShield: AnimateSword(DeltaSeconds); break;
	case ERimeWeaponType::Crossbow: AnimateCrossbow(); break;
	case ERimeWeaponType::Staff: AnimateStaff(Now); break;
	}
}

void ARimePlayer::AnimateDagger(float Now)
{
	FVector L(38.f, 20.f, -20.f + FMath::Sin(Now * 1.7f) * 0.5f);
	FRotator R(10.f, -12.f, 0.f);
	if (MeleeTime >= 0.f)
	{
		// Quick jab: out fast, back slower.
		const float P = MeleeTime / MeleeDuration;
		const float Thrust = P < 0.3f ? RimeEase(P / 0.3f) : 1.f - RimeEase((P - 0.3f) / 0.7f);
		L += FVector(30.f, -14.f, 7.f) * Thrust;
		R += FRotator(-8.f, 16.f, -20.f) * Thrust;
	}
	WeaponRoots[0]->SetRelativeLocationAndRotation(L, R);
}

void ARimePlayer::AnimateSword(float DeltaSeconds)
{
	// Three key poses per swing: rest -> wound up -> follow-through -> rest. Alternate swings mirror.
	const FVector RestL(40.f, 24.f, -24.f);
	const FRotator RestR(50.f, -10.f, 8.f);
	const FVector WindL = bSwingMirror ? FVector(40.f, -2.f, -6.f) : FVector(36.f, 36.f, -2.f);
	const FRotator WindR = bSwingMirror ? FRotator(70.f, -55.f, 35.f) : FRotator(78.f, 35.f, -25.f);
	const FVector EndL = bSwingMirror ? FVector(44.f, 36.f, -30.f) : FVector(44.f, -18.f, -28.f);
	const FRotator EndR = bSwingMirror ? FRotator(-12.f, 48.f, -40.f) : FRotator(-18.f, -70.f, 50.f);

	FVector L = RestL;
	FQuat Q(RestR);
	if (MeleeTime >= 0.f)
	{
		const float P = MeleeTime / MeleeDuration;
		if (P < 0.25f)
		{
			const float T = RimeEase(P / 0.25f);
			L = FMath::Lerp(RestL, WindL, T);
			Q = FQuat::Slerp(FQuat(RestR), FQuat(WindR), T);
		}
		else if (P < 0.5f)
		{
			const float T = (P - 0.25f) / 0.25f;
			L = FMath::Lerp(WindL, EndL, T);
			Q = FQuat::Slerp(FQuat(WindR), FQuat(EndR), T);
		}
		else
		{
			const float T = RimeEase((P - 0.5f) / 0.5f);
			L = FMath::Lerp(EndL, RestL, T);
			Q = FQuat::Slerp(FQuat(EndR), FQuat(RestR), T);
		}
	}
	L += FVector(-4.f, 6.f, -10.f) * BlockBlend;      // sword drops out of the way behind the shield
	SwordNode->SetRelativeLocationAndRotation(L, Q.Rotator());

	// Shield: slung low at rest, snapped up to cover the centre when blocking, punched out on a parry.
	const FVector ShieldL = FMath::Lerp(FVector(34.f, -30.f, -27.f), FVector(33.f, -7.f, -7.f), BlockBlend) + FVector(14.f * ParryFlash / 0.45f, 0.f, 0.f);
	const FQuat ShieldQ = FQuat::Slerp(FQuat(FRotator(-18.f, 28.f, 0.f)), FQuat(FRotator(0.f, 5.f, 0.f)), BlockBlend);
	ShieldNode->SetRelativeLocationAndRotation(ShieldL, ShieldQ.Rotator());
}

void ARimePlayer::AnimateBow(float Now)
{
	const float D = Draw;
	// The bow comes up and straightens as it is drawn.
	const FVector L = FMath::Lerp(FVector(46.f, -8.f, -8.f), FVector(54.f, -3.f, -3.f), D) + FVector(0.f, 0.f, FMath::Sin(Now * 1.6f) * 0.4f);
	WeaponRoots[1]->SetRelativeLocationAndRotation(L, FRotator(0.f, 0.f, FMath::Lerp(14.f, 5.f, D)));

	// Limbs flex back with the draw; the string runs from each tip to the nock point.
	const float TipX = -12.f - 6.f * D;
	const float TipZ = 40.f - 3.f * D;
	const float MidX = -4.f - 2.f * D;
	const float MidZ = 24.f;
	const float Twang = ReleaseAge < 0.5f ? FMath::Sin(ReleaseAge * 85.f) * FMath::Exp(-ReleaseAge * 13.f) * 5.f : 0.f;
	const float NockX = TipX - 26.f * D + Twang;
	const FVector Nock(NockX, 0.f, 0.f);

	RimePlaceSegment(BowLimbs[0], FVector(0, 0, 6.f), FVector(MidX, 0, MidZ), 3.2f);
	RimePlaceSegment(BowLimbs[1], FVector(MidX, 0, MidZ), FVector(TipX, 0, TipZ), 2.4f);
	RimePlaceSegment(BowLimbs[2], FVector(0, 0, -6.f), FVector(MidX, 0, -MidZ), 3.2f);
	RimePlaceSegment(BowLimbs[3], FVector(MidX, 0, -MidZ), FVector(TipX, 0, -TipZ), 2.4f);
	RimePlaceSegment(BowStrings[0], FVector(TipX, 0, TipZ), Nock, 0.5f);
	RimePlaceSegment(BowStrings[1], FVector(TipX, 0, -TipZ), Nock, 0.5f);

	// After a shot the hand drops for a fresh arrow, then brings it up onto the string.
	const bool bArrow = Slots[Current].Ammo > 0 && NockTimer < 0.2f;
	const float Rise = FMath::Clamp(NockTimer / 0.2f, 0.f, 1.f);
	BowArrow->SetVisibility(bArrow, true);
	BowArrow->SetRelativeLocation(FVector(NockX, -2.2f, -16.f * Rise));
	BowHand->SetRelativeLocation(bArrow ? FVector(NockX - 3.f, 0.f, -1.5f - 16.f * Rise) : FVector(NockX - 3.f, 6.f, -22.f));
}

void ARimePlayer::AnimateCrossbow()
{
	const bool bCranking = ReloadTimer > 0.f;
	const float P = bCranking ? 1.f - ReloadTimer / 1.3f : 0.f;
	const float Cocked = bBoltLoaded ? 1.f : (bCranking ? RimeEase((P - 0.15f) / 0.55f) : 0.f);
	const float Tilt = bCranking ? FMath::Min(P / 0.15f, 1.f) * FMath::Min((1.f - P) / 0.15f, 1.f) : 0.f;

	// Tips the bow down and across while the string is hauled back.
	const FVector L = FVector(42.f, 16.f, -17.f) + FVector(-2.f, -6.f, -6.f) * Tilt;
	const FRotator R(Kick * 0.8f - 28.f * Tilt, -3.f - 8.f * Tilt, 20.f * Tilt);
	WeaponRoots[3]->SetRelativeLocationAndRotation(L, R);

	const float ProdX = 24.f - 5.f * Cocked;
	const FVector Latch(24.f - 24.f * Cocked, 0.f, 3.f);
	const FVector Centre(24.f, 0.f, 2.5f);
	RimePlaceSegment(XbowProd[0], Centre, FVector(ProdX, 22.f, 2.5f), 2.6f);
	RimePlaceSegment(XbowProd[1], Centre, FVector(ProdX, -22.f, 2.5f), 2.6f);
	RimePlaceSegment(XbowStrings[0], FVector(ProdX, 22.f, 2.5f), Latch, 0.5f);
	RimePlaceSegment(XbowStrings[1], FVector(ProdX, -22.f, 2.5f), Latch, 0.5f);

	XbowBolt->SetVisibility(bBoltLoaded || (bCranking && P > 0.8f), true);
	XbowBolt->SetRelativeLocation(FVector(Latch.X + 1.f, 0.f, 4.2f));
}

void ARimePlayer::AnimateStaff(float Now)
{
	FVector L(34.f, 22.f, -32.f);
	FRotator R(55.f, -8.f, 0.f);
	float Flare = 0.f;
	if (CastTime >= 0.f)
	{
		// Thrust the head forward; the orb swells just as the fireball leaves.
		const float P = CastTime / 0.5f;
		const float Thrust = P < 0.4f ? RimeEase(P / 0.4f) : 1.f - RimeEase((P - 0.4f) / 0.6f);
		Flare = FMath::Max(0.f, 1.f - FMath::Abs(P - 0.4f) / 0.25f);
		L += FVector(16.f, -9.f, 10.f) * Thrust;
		R.Pitch -= 30.f * Thrust;
	}
	WeaponRoots[4]->SetRelativeLocationAndRotation(L, R);

	const float Charge = Mana / 100.f;      // the orb visibly shrinks as mana runs low
	const float OrbSize = 11.f * (0.6f + 0.4f * Charge) * (1.f + 0.08f * FMath::Sin(Now * 5.f) + 1.3f * Flare);
	StaffOrb->SetRelativeScale3D(FVector(OrbSize / 100.f));
	StaffLight->SetIntensity(1500.f * (0.4f + 0.6f * Charge) + 9000.f * Flare);
}
