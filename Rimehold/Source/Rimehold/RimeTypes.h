#pragma once

#include "CoreMinimal.h"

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
		{ TEXT("Rimecrawler"),   100.f, 260.f, 20.f,  125.f, 1.0f,  34.f,  70.f, FLinearColor(0.55f, 0.75f, 0.95f),   60, false, false },
		{ TEXT("Cinder Imp"),     50.f, 480.f, 12.f,  115.f, 0.7f,  26.f,  45.f, FLinearColor(1.00f, 0.40f, 0.08f),   50, false, false },
		{ TEXT("Glass Hound"),    80.f, 560.f, 18.f,  120.f, 0.9f,  30.f,  40.f, FLinearColor(0.20f, 0.95f, 0.90f),   70, false, false },
		{ TEXT("Vault Brute"),   450.f, 200.f, 40.f,  160.f, 1.5f,  55.f, 110.f, FLinearColor(0.22f, 0.25f, 0.33f),  150, false, false },
		{ TEXT("Hexlamp"),        90.f, 220.f, 15.f, 1400.f, 2.2f,  30.f,  60.f, FLinearColor(0.60f, 0.25f, 0.95f),   90, true,  false },
		{ TEXT("The Thaw-Warden"),      6000.f, 240.f, 50.f, 265.f, 1.6f, 110.f, 220.f, FLinearColor(0.75f, 0.90f, 1.00f), 1500, false, true },
		{ TEXT("Mother Cinder"),        4500.f, 280.f, 35.f, 245.f, 1.4f,  95.f, 190.f, FLinearColor(0.95f, 0.25f, 0.05f), 1500, false, true },
		{ TEXT("Gravemarshal Oon"),     5500.f, 300.f, 45.f, 255.f, 1.5f, 100.f, 210.f, FLinearColor(0.35f, 0.60f, 0.30f), 1500, false, true },
	};
	return Table[(int32)Kind];
}

// ---------- Weapons ----------

struct FRimeWeaponDef
{
	const TCHAR* Name;
	float Damage;
	float FireInterval;
	int32 MagSize;
	int32 ReserveMax;
	float ReloadTime;
	int32 Pellets;
	float SpreadDeg;
	bool bAuto;
	int32 Cost;
	FLinearColor Color;
};

constexpr int32 RimeWeaponCount = 4;

inline const FRimeWeaponDef& RimeWeapon(int32 Index)
{
	static const FRimeWeaponDef Table[RimeWeaponCount] = {
		{ TEXT("Vigil Sidearm"), 35.f, 0.22f,  8,  96, 1.3f, 1, 0.4f, false,    0, FLinearColor(0.70f, 0.70f, 0.75f) },
		{ TEXT("Scatterhorn"),   28.f, 0.75f,  6,  48, 2.2f, 8, 5.0f, false, 1200, FLinearColor(0.85f, 0.55f, 0.20f) },
		{ TEXT("Stormreel"),     30.f, 0.09f, 32, 224, 2.0f, 1, 1.6f, true,  1500, FLinearColor(0.25f, 0.55f, 1.00f) },
		{ TEXT("Longwake"),     160.f, 0.60f,  5,  40, 2.4f, 1, 0.0f, false, 2000, FLinearColor(0.80f, 0.20f, 0.60f) },
	};
	return Table[FMath::Clamp(Index, 0, RimeWeaponCount - 1)];
}

struct FRimeWeaponState
{
	int32 Def = -1;       // index into RimeWeapon(), -1 = empty slot
	int32 Mag = 0;
	int32 Reserve = 0;
	bool bForged = false;

	bool IsValid() const { return Def >= 0; }
	int32 MagSize() const { return bForged ? RimeWeapon(Def).MagSize * 3 / 2 : RimeWeapon(Def).MagSize; }
	int32 ReserveMax() const { return bForged ? RimeWeapon(Def).ReserveMax * 3 / 2 : RimeWeapon(Def).ReserveMax; }
	float Damage() const { return RimeWeapon(Def).Damage * (bForged ? 2.5f : 1.f); }
};

// ---------- Map ----------

enum class ERimeZone : uint8 { Nave, Ossuary, Furnace, Bellcourt, Count };

enum class ERimeInteractKind : uint8 { WallBuy, Gate, Forge, AmmoCache };
