#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"

// ---------- Enemies ----------

enum class ERimeEnemyKind : uint8
{
	Rimecrawler,   // baseline shambler
	CinderImp,     // small, quick, fragile
	GlassHound,    // very fast flanker
	VaultBrute,    // slow tank
	Hexlamp,       // ranged caster
	ThawWarden,    // boss: shockwave slam (jump it)
	MotherCinder,  // boss: ember fan + imp broods
	Gravemarshal,  // boss: locked-direction charge
};

struct FRimeEnemyStats
{
	const TCHAR* Name;
	float Health;
	float Speed;
	float Damage;
	float AttackRange;     // centre-to-centre
	float AttackInterval;
	float Radius;
	float HalfHeight;
	FLinearColor Color;
	int32 Bounty;
	bool bRanged;
	bool bBoss;
};

inline const FRimeEnemyStats& RimeEnemyStats(ERimeEnemyKind Kind)
{
	static const FRimeEnemyStats Table[] = {
		{ TEXT("Rimecrawler"),   100.f, 260.f, 20.f,  125.f, 1.3f,  34.f,  70.f, FLinearColor(0.35f, 0.70f, 1.00f),   60, false, false },
		{ TEXT("Cinder Imp"),     50.f, 480.f, 12.f,  115.f, 1.0f,  26.f,  45.f, FLinearColor(1.00f, 0.35f, 0.05f),   50, false, false },
		{ TEXT("Glass Hound"),    80.f, 560.f, 18.f,  120.f, 1.2f,  30.f,  40.f, FLinearColor(0.10f, 0.95f, 0.80f),   70, false, false },
		{ TEXT("Vault Brute"),   450.f, 200.f, 40.f,  160.f, 1.8f,  55.f, 110.f, FLinearColor(0.45f, 0.35f, 0.75f),  150, false, false },
		{ TEXT("Hexlamp"),        90.f, 220.f, 15.f, 1400.f, 2.2f,  30.f,  60.f, FLinearColor(0.75f, 0.25f, 1.00f),   90, true,  false },
		{ TEXT("The Thaw-Warden"),      6000.f, 240.f, 50.f, 265.f, 1.9f, 110.f, 220.f, FLinearColor(0.55f, 0.85f, 1.00f), 1500, false, true },
		{ TEXT("Mother Cinder"),        4500.f, 280.f, 35.f, 245.f, 1.7f,  95.f, 190.f, FLinearColor(1.00f, 0.25f, 0.05f), 1500, false, true },
		{ TEXT("Gravemarshal Oon"),     5500.f, 300.f, 45.f, 255.f, 1.8f, 100.f, 210.f, FLinearColor(0.35f, 0.75f, 0.30f), 1500, false, true },
	};
	return Table[(int32)Kind];
}

// ---------- Weapons ----------

enum class ERimeWeaponType : uint8 { Dagger, Bow, SwordShield, Crossbow, Staff };

struct FRimeWeaponDef
{
	const TCHAR* Name;
	ERimeWeaponType Type;
	float Damage;
	int32 Cost;
	int32 AmmoMax;         // 0 = no ammo (melee, or mana for the staff)
	const TCHAR* AmmoName;
	FLinearColor Color;
};

constexpr int32 RimeWeaponCount = 5;
constexpr int32 RimeSlotCount = 3;      // slot 0 is always the dagger

inline const FRimeWeaponDef& RimeWeapon(int32 Index)
{
	static const FRimeWeaponDef Table[RimeWeaponCount] = {
		{ TEXT("Vigil Dagger"),      ERimeWeaponType::Dagger,       45.f,    0,  0, TEXT(""),       FLinearColor(0.75f, 0.80f, 0.90f) },
		{ TEXT("Thornbow"),          ERimeWeaponType::Bow,         150.f, 1000, 40, TEXT("arrows"), FLinearColor(0.35f, 0.80f, 0.25f) },
		{ TEXT("Wardblade & Aegis"), ERimeWeaponType::SwordShield, 120.f, 1500,  0, TEXT(""),       FLinearColor(0.30f, 0.55f, 1.00f) },
		{ TEXT("Ironjaw Crossbow"),  ERimeWeaponType::Crossbow,    230.f, 2000, 24, TEXT("bolts"),  FLinearColor(0.95f, 0.75f, 0.20f) },
		{ TEXT("Emberwake Staff"),   ERimeWeaponType::Staff,       110.f, 2500,  0, TEXT(""),       FLinearColor(1.00f, 0.40f, 0.10f) },
	};
	return Table[FMath::Clamp(Index, 0, RimeWeaponCount - 1)];
}

struct FRimeWeaponState
{
	int32 Def = -1;       // index into RimeWeapon(), -1 = empty slot
	int32 Ammo = 0;
	bool bForged = false;

	bool IsValid() const { return Def >= 0; }
	ERimeWeaponType Type() const { return RimeWeapon(Def).Type; }
	int32 AmmoMax() const { return bForged ? RimeWeapon(Def).AmmoMax * 3 / 2 : RimeWeapon(Def).AmmoMax; }
	float Damage() const { return RimeWeapon(Def).Damage * (bForged ? 2.2f : 1.f); }
};

// ---------- Map ----------

enum class ERimeZone : uint8 { Nave, Ossuary, Furnace, Bellcourt, Count };

enum class ERimeInteractKind : uint8 { WallBuy, Gate, Forge, AmmoCache };

// ---------- Sound effects (all synthesised in RimeAudio.cpp) ----------

enum class ERimeSfx : uint8
{
	DaggerSwing, SwordSwing, MeleeHit, Block, Parry,
	BowDraw, BowRelease, ArrowHit, CrossbowFire, CrossbowCrank,
	FireCast, Explosion,
	EnemyHit, EnemyDie, EnemyGrowl, EnemySpawn, EnemyBolt,
	PlayerHurt, Buy, Deny, GateBreak, WaveHorn, Bell, BossRoar, BossSlam,
	Footstep, Jump, Land, Swap, Forge, Wind,
	Count
};

// ---------- Helpers ----------

/** Stretch a unit cylinder (axis Z, 100 long) so it runs from A to B in the parent's space. */
inline void RimePlaceSegment(USceneComponent* Comp, const FVector& A, const FVector& B, float Thick)
{
	if (!Comp)
	{
		return;
	}
	const FVector Delta = B - A;
	const float Len = Delta.Size();
	if (Len < 0.01f)
	{
		return;
	}
	Comp->SetRelativeLocationAndRotation((A + B) * 0.5f, FRotationMatrix::MakeFromZ(Delta).Rotator());
	Comp->SetRelativeScale3D(FVector(Thick / 100.f, Thick / 100.f, Len / 100.f));
}

inline float RimeEase(float X)
{
	const float C = FMath::Clamp(X, 0.f, 1.f);
	return C * C * (3.f - 2.f * C);
}
