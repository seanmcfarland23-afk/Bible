#include "RimePlayer.h"
#include "RimeEnemy.h"
#include "RimeFX.h"
#include "RimeGameMode.h"
#include "RimeInteractable.h"
#include "RimeShot.h"

#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"

namespace
{
	const float WalkSpeed = 600.f;
	const float SprintSpeed = 880.f;
	const float LookSensitivity = 0.9f;
	const float InteractReach = 220.f;
	const float ParryWindow = 0.28f;      // seconds after raising the shield
	const float StaffCost = 20.f;
	const float BowDrawTime = 0.7f;
	const float CrossbowReload = 1.3f;
}

ARimePlayer::ARimePlayer()
{
	PrimaryActorTick.bCanEverTick = true;

	GetCapsuleComponent()->InitCapsuleSize(42.f, 92.f);
	bUseControllerRotationYaw = true;

	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(GetCapsuleComponent());
	Camera->SetRelativeLocation(FVector(0.f, 0.f, 68.f));
	Camera->bUsePawnControlRotation = true;
	Camera->SetFieldOfView(95.f);

	ViewRoot = CreateDefaultSubobject<USceneComponent>(TEXT("ViewRoot"));
	ViewRoot->SetupAttachment(Camera);

	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->MaxWalkSpeed = WalkSpeed;
	Move->JumpZVelocity = 520.f;
	Move->AirControl = 0.5f;
	Move->MaxAcceleration = 4000.f;
	Move->BrakingDecelerationWalking = 3000.f;
}

void ARimePlayer::BeginPlay()
{
	Super::BeginPlay();
	GameMode = GetWorld()->GetAuthGameMode<ARimeGameMode>();
	if (GameMode)
	{
		BuildViewModels();
	}
	GiveWeapon(0);
}

void ARimePlayer::Sfx(ERimeSfx Id, float Volume, float Pitch)
{
	if (GameMode)
	{
		GameMode->PlaySfx(Id, Volume, Pitch);
	}
}

void ARimePlayer::Landed(const FHitResult& Hit)
{
	Super::Landed(Hit);
	LandDip = -9.f;
	Sfx(ERimeSfx::Land, 0.7f, FMath::FRandRange(0.9f, 1.1f));
}

// ---------------------------------------------------------------- economy / inventory

bool ARimePlayer::SpendPoints(int32 Cost)
{
	if (Points < Cost)
	{
		return false;
	}
	Points -= Cost;
	return true;
}

bool ARimePlayer::HasWeapon(int32 Def) const
{
	for (const FRimeWeaponState& S : Slots)
	{
		if (S.Def == Def) return true;
	}
	return false;
}

void ARimePlayer::GiveWeapon(int32 Def)
{
	// Slot 0 always keeps the dagger; bought weapons go in 1 and 2.
	int32 Slot = 0;
	if (Def != 0)
	{
		if (!Slots[1].IsValid()) Slot = 1;
		else if (!Slots[2].IsValid()) Slot = 2;
		else Slot = (Current == 0) ? 1 : Current;
	}
	FRimeWeaponState& S = Slots[Slot];
	S = FRimeWeaponState();
	S.Def = Def;
	S.Ammo = S.AmmoMax();
	if (S.Type() == ERimeWeaponType::Crossbow)
	{
		bBoltLoaded = true;
		ReloadTimer = 0.f;
	}
	Current = -1;
	SwitchTo(Slot);
}

void ARimePlayer::RefillWeapon(int32 Def)
{
	for (FRimeWeaponState& S : Slots)
	{
		if (S.Def == Def)
		{
			S.Ammo = S.AmmoMax();
		}
	}
}

bool ARimePlayer::RefillAll()
{
	bool bAny = false;
	for (FRimeWeaponState& S : Slots)
	{
		if (S.IsValid() && S.Ammo < S.AmmoMax())
		{
			S.Ammo = S.AmmoMax();
			bAny = true;
		}
	}
	return bAny;
}

void ARimePlayer::ForgeCurrent()
{
	FRimeWeaponState& S = Slots[Current];
	S.bForged = true;
	S.Ammo = S.AmmoMax();
	RefreshViewModel();
}

void ARimePlayer::SwitchTo(int32 Slot)
{
	if (Slot == Current || Slot < 0 || Slot >= RimeSlotCount || !Slots[Slot].IsValid())
	{
		return;
	}
	Current = Slot;
	MeleeTime = -1.f;
	CastTime = -1.f;
	bDrawing = false;
	bBlocking = false;
	Draw = 0.f;
	NockTimer = 0.f;
	if (ReloadTimer > 0.f)
	{
		ReloadTimer = 0.f;       // an interrupted crank starts over
	}
	SwitchTimer = 0.25f;
	Sfx(ERimeSfx::Swap, 0.6f, FMath::FRandRange(0.9f, 1.1f));
	RefreshViewModel();
}

// ---------------------------------------------------------------- taking damage

void ARimePlayer::ReceiveDamage(float Amount)
{
	if (bDead || Amount <= 0.f)
	{
		return;
	}
	Health -= Amount;
	RegenDelay = 4.f;
	HurtTime = 0.5f;
	Sfx(ERimeSfx::PlayerHurt, 0.9f, FMath::FRandRange(0.9f, 1.1f));
	if (Health <= 0.f)
	{
		Health = 0.f;
		bDead = true;
		GetCharacterMovement()->DisableMovement();
		if (ViewRoot)
		{
			ViewRoot->SetVisibility(false, true);
		}
		if (GameMode)
		{
			GameMode->OnPlayerDied();
		}
	}
}

void ARimePlayer::ReceiveHit(float Amount, AActor* Source, bool bMelee)
{
	if (bDead)
	{
		return;
	}
	if (bBlocking && Source)
	{
		FVector ToSource = Source->GetActorLocation() - GetActorLocation();
		ToSource.Z = 0.f;
		const bool bFacing = FVector::DotProduct(ToSource.GetSafeNormal(), GetActorForwardVector()) > 0.25f;
		if (bFacing)
		{
			const FVector SparkAt = Camera->GetComponentLocation() + Camera->GetForwardVector() * 60.f;
			if (BlockTime <= ParryWindow)
			{
				// Perfect parry: no damage, and the attacker reels.
				ParryFlash = 0.45f;
				Kick = 8.f;
				Sfx(ERimeSfx::Parry, 1.f, FMath::FRandRange(0.95f, 1.05f));
				if (GameMode)
				{
					GameMode->Burst(SparkAt, FLinearColor(10.f, 9.f, 4.f), 14, 500.f, 7.f, 0.4f);
				}
				if (ARimeEnemy* Enemy = Cast<ARimeEnemy>(Source))
				{
					Enemy->Stagger(1.8f);
					Enemy->ApplyHit(Slots[Current].Damage() * 0.6f, ToSource.GetSafeNormal());
					OnDealtHit(25);
				}
				return;
			}
			// Ordinary block: bolts are stopped, blows are blunted.
			Kick = 5.f;
			Sfx(ERimeSfx::Block, 0.9f, FMath::FRandRange(0.9f, 1.1f));
			if (GameMode)
			{
				GameMode->Burst(SparkAt, FLinearColor(0.9f, 0.9f, 1.f), 5, 300.f, 6.f, 0.3f, 600.f, false);
			}
			ReceiveDamage(bMelee ? Amount * 0.3f : 0.f);
			return;
		}
	}
	ReceiveDamage(Amount);
}

void ARimePlayer::OnDealtHit(int32 Reward)
{
	AddPoints(Reward);
	HitMarkerTime = 0.12f;
}

// ---------------------------------------------------------------- attacking

void ARimePlayer::StartMelee(float Duration, float HitAt)
{
	MeleeTime = 0.f;
	MeleeDuration = Duration;
	MeleeHitAt = HitAt;
	bMeleeHitDone = false;
}

void ARimePlayer::MeleeStrike()
{
	const FRimeWeaponState& Wp = Slots[Current];
	const bool bSword = Wp.Type() == ERimeWeaponType::SwordShield;
	const float Reach = bSword ? 250.f : 175.f;
	const float MinDot = bSword ? 0.2f : 0.6f;
	const FVector Eye = Camera->GetComponentLocation();
	const FVector Aim = Camera->GetForwardVector().GetSafeNormal2D();

	ARimeEnemy* Nearest = nullptr;
	float NearestDist = 1.e9f;
	TArray<ARimeEnemy*> Struck;
	for (TActorIterator<ARimeEnemy> It(GetWorld()); It; ++It)
	{
		ARimeEnemy* Enemy = *It;
		if (!Enemy->IsAlive())
		{
			continue;
		}
		FVector To = Enemy->GetActorLocation() - Eye;
		To.Z = 0.f;
		const float Gap = To.Size() - Enemy->GetStats().Radius;
		if (Gap > Reach || FVector::DotProduct(To.GetSafeNormal(), Aim) < MinDot)
		{
			continue;
		}
		Struck.Add(Enemy);
		if (Gap < NearestDist)
		{
			NearestDist = Gap;
			Nearest = Enemy;
		}
	}
	if (!bSword)
	{
		Struck.Reset();
		if (Nearest)
		{
			Struck.Add(Nearest);       // the dagger only finds one target
		}
	}
	for (ARimeEnemy* Enemy : Struck)
	{
		const FVector At = Enemy->GetActorLocation();
		Enemy->ApplyHit(Wp.Damage(), Aim);
		OnDealtHit();
		if (GameMode)
		{
			GameMode->Burst(At, Enemy->GetStats().Color * 3.f, 6, 380.f, 9.f, 0.35f);
		}
	}
	if (Struck.Num() > 0)
	{
		Sfx(ERimeSfx::MeleeHit, 0.9f, FMath::FRandRange(0.9f, 1.15f));
		Kick = 3.f;
	}
}

void ARimePlayer::LaunchShot(int32 ShotKind, const FVector& From, float Speed, float Power)
{
	// Aim at whatever is under the crosshair so shots from an off-centre weapon still land there.
	const FVector Eye = Camera->GetComponentLocation();
	const FVector Fwd = Camera->GetForwardVector();
	FVector AimPoint = Eye + Fwd * 12000.f;
	FHitResult Hit;
	FCollisionQueryParams Q(SCENE_QUERY_STAT(RimeAim), false, this);
	if (GetWorld()->LineTraceSingleByChannel(Hit, Eye + Fwd * 80.f, AimPoint, ECC_Visibility, Q))
	{
		AimPoint = Hit.ImpactPoint;
	}
	FVector Dir = (AimPoint - From).GetSafeNormal();
	if (FVector::DotProduct(Dir, Fwd) < 0.5f)
	{
		Dir = Fwd;      // target is closer than the muzzle: just shoot straight
	}
	FActorSpawnParameters SP;
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ARimeShot* Shot = GetWorld()->SpawnActor<ARimeShot>(ARimeShot::StaticClass(), FTransform(Dir.Rotation(), From), SP))
	{
		Shot->Fire(GameMode, this, (ERimeShotKind)ShotKind, Dir, Speed, Power, Slots[Current].bForged);
	}
}

void ARimePlayer::ReleaseBow()
{
	FRimeWeaponState& Wp = Slots[Current];
	bDrawing = false;
	if (Draw > 0.15f && Wp.Ammo > 0)
	{
		const FVector From = Camera->GetComponentLocation() + Camera->GetForwardVector() * 60.f - Camera->GetUpVector() * 6.f;
		LaunchShot((int32)ERimeShotKind::Arrow, From, FMath::Lerp(1800.f, 5400.f, Draw), Wp.Damage() * FMath::Lerp(0.25f, 1.f, Draw));
		--Wp.Ammo;
		NockTimer = 0.45f;
		ReleaseAge = 0.f;
		Kick = 4.f * Draw;
		Sfx(ERimeSfx::BowRelease, 0.6f + 0.4f * Draw, FMath::FRandRange(0.95f, 1.08f));
	}
	Draw = 0.f;
}

void ARimePlayer::FireCrossbow()
{
	FRimeWeaponState& Wp = Slots[Current];
	const FVector From = Camera->GetComponentLocation() + Camera->GetForwardVector() * 70.f - Camera->GetUpVector() * 8.f;
	LaunchShot((int32)ERimeShotKind::Bolt, From, 7200.f, Wp.Damage());
	--Wp.Ammo;
	bBoltLoaded = false;
	Kick = 9.f;
	Sfx(ERimeSfx::CrossbowFire, 1.f, FMath::FRandRange(0.95f, 1.05f));
}

void ARimePlayer::UpdateCombat(float DeltaSeconds)
{
	FRimeWeaponState& Wp = Slots[Current];

	if (MeleeTime >= 0.f)
	{
		MeleeTime += DeltaSeconds;
		if (!bMeleeHitDone && MeleeTime >= MeleeHitAt)
		{
			bMeleeHitDone = true;
			MeleeStrike();
		}
		if (MeleeTime >= MeleeDuration)
		{
			MeleeTime = -1.f;
		}
	}

	if (CastTime >= 0.f)
	{
		CastTime += DeltaSeconds;
		if (!bCastDone && CastTime >= 0.2f)
		{
			bCastDone = true;
			const FVector From = StaffOrb ? StaffOrb->GetComponentLocation() : Camera->GetComponentLocation() + Camera->GetForwardVector() * 70.f;
			LaunchShot((int32)ERimeShotKind::Fireball, From, 2600.f, Wp.Damage());
			Kick = 6.f;
		}
		if (CastTime >= 0.5f)
		{
			CastTime = -1.f;
		}
	}

	NockTimer = FMath::Max(NockTimer - DeltaSeconds, 0.f);
	ReleaseAge += DeltaSeconds;
	if (bBlocking)
	{
		BlockTime += DeltaSeconds;
	}

	// The crossbow cranks itself back whenever it is in hand and empty.
	if (Wp.Type() == ERimeWeaponType::Crossbow && SwitchTimer <= 0.f)
	{
		if (ReloadTimer > 0.f)
		{
			ReloadTimer -= DeltaSeconds;
			if (ReloadTimer <= 0.f)
			{
				ReloadTimer = 0.f;
				bBoltLoaded = true;
			}
		}
		else if (!bBoltLoaded && Wp.Ammo > 0)
		{
			ReloadTimer = CrossbowReload;
			Sfx(ERimeSfx::CrossbowCrank, 0.8f, 1.f);
		}
	}

	ManaDelay = FMath::Max(ManaDelay - DeltaSeconds, 0.f);
	if (ManaDelay <= 0.f)
	{
		Mana = FMath::Min(Mana + 16.f * DeltaSeconds, 100.f);
	}
}

// ---------------------------------------------------------------- tick / input

void ARimePlayer::HandleInput(APlayerController* PC, float DeltaSeconds)
{
	// Look
	float DX = 0.f, DY = 0.f;
	PC->GetInputMouseDelta(DX, DY);
	FRotator Rot = PC->GetControlRotation();
	Rot.Yaw += DX * LookSensitivity;
	Rot.Pitch = FMath::Clamp(FRotator::NormalizeAxis(Rot.Pitch) + DY * LookSensitivity, -85.f, 85.f);
	Rot.Roll = 0.f;
	PC->SetControlRotation(Rot);
	SwayYaw = FMath::FInterpTo(SwayYaw, FMath::Clamp(-DX * 0.8f, -5.f, 5.f), DeltaSeconds, 8.f);
	SwayPitch = FMath::FInterpTo(SwayPitch, FMath::Clamp(-DY * 0.8f, -4.f, 4.f), DeltaSeconds, 8.f);

	// Move
	const float Fwd = (PC->IsInputKeyDown(EKeys::W) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::S) ? 1.f : 0.f);
	const float Right = (PC->IsInputKeyDown(EKeys::D) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::A) ? 1.f : 0.f);
	const FRotator YawRot(0.f, Rot.Yaw, 0.f);
	AddMovementInput(YawRot.Vector(), Fwd);
	AddMovementInput(FRotationMatrix(YawRot).GetUnitAxis(EAxis::Y), Right);
	const bool bSprint = PC->IsInputKeyDown(EKeys::LeftShift) && Fwd > 0.f && !bDrawing && !bBlocking;
	float MoveSpeed = bSprint ? SprintSpeed : WalkSpeed;
	if (bDrawing || bBlocking)
	{
		MoveSpeed *= 0.6f;
	}
	GetCharacterMovement()->MaxWalkSpeed = MoveSpeed;
	if (PC->WasInputKeyJustPressed(EKeys::SpaceBar) && !GetCharacterMovement()->IsFalling())
	{
		Jump();
		Sfx(ERimeSfx::Jump, 0.6f, 1.f);
	}

	// Weapon select
	if (PC->WasInputKeyJustPressed(EKeys::One)) SwitchTo(0);
	if (PC->WasInputKeyJustPressed(EKeys::Two)) SwitchTo(1);
	if (PC->WasInputKeyJustPressed(EKeys::Three)) SwitchTo(2);
	const bool bNext = PC->WasInputKeyJustPressed(EKeys::Q) || PC->WasInputKeyJustPressed(EKeys::MouseScrollDown);
	const bool bPrev = PC->WasInputKeyJustPressed(EKeys::MouseScrollUp);
	if (bNext || bPrev)
	{
		for (int32 Step = 1; Step < RimeSlotCount; ++Step)
		{
			const int32 Slot = (Current + (bNext ? Step : RimeSlotCount - Step)) % RimeSlotCount;
			if (Slots[Slot].IsValid())
			{
				SwitchTo(Slot);
				break;
			}
		}
	}

	// Attack / block
	const bool bFireHeld = PC->IsInputKeyDown(EKeys::LeftMouseButton);
	const bool bFirePressed = PC->WasInputKeyJustPressed(EKeys::LeftMouseButton);
	const bool bAltHeld = PC->IsInputKeyDown(EKeys::RightMouseButton);
	const bool bReady = SwitchTimer <= 0.f;
	FRimeWeaponState& Wp = Slots[Current];
	bool bWantBlock = false;

	switch (Wp.Type())
	{
	case ERimeWeaponType::Dagger:
		if (bFireHeld && bReady && MeleeTime < 0.f)
		{
			StartMelee(0.3f, 0.09f);
			Sfx(ERimeSfx::DaggerSwing, 0.8f, FMath::FRandRange(0.9f, 1.2f));
		}
		break;
	case ERimeWeaponType::SwordShield:
		bWantBlock = bAltHeld && bReady && MeleeTime < 0.f;
		if (bFirePressed && bReady && MeleeTime < 0.f && !bWantBlock)
		{
			StartMelee(0.55f, 0.2f);
			bSwingMirror = !bSwingMirror;
			Sfx(ERimeSfx::SwordSwing, 0.9f, FMath::FRandRange(0.9f, 1.1f));
		}
		break;
	case ERimeWeaponType::Bow:
		if (bFireHeld && bReady && NockTimer <= 0.f && Wp.Ammo > 0)
		{
			if (!bDrawing)
			{
				bDrawing = true;
				Sfx(ERimeSfx::BowDraw, 0.8f, FMath::FRandRange(0.95f, 1.05f));
			}
			Draw = FMath::Min(Draw + DeltaSeconds / BowDrawTime, 1.f);
		}
		else if (bDrawing)
		{
			ReleaseBow();
		}
		else if (bFirePressed && Wp.Ammo <= 0)
		{
			Sfx(ERimeSfx::Deny, 0.7f, 1.f);
		}
		break;
	case ERimeWeaponType::Crossbow:
		if (bFirePressed && bReady)
		{
			if (bBoltLoaded && Wp.Ammo > 0)
			{
				FireCrossbow();
			}
			else if (Wp.Ammo <= 0)
			{
				Sfx(ERimeSfx::Deny, 0.7f, 1.f);
			}
		}
		break;
	case ERimeWeaponType::Staff:
		if (bFireHeld && bReady && CastTime < 0.f)
		{
			if (Mana >= StaffCost)
			{
				Mana -= StaffCost;
				ManaDelay = 0.9f;
				CastTime = 0.f;
				bCastDone = false;
				Sfx(ERimeSfx::FireCast, 0.9f, FMath::FRandRange(0.92f, 1.08f));
			}
			else if (bFirePressed)
			{
				Sfx(ERimeSfx::Deny, 0.7f, 1.f);
			}
		}
		break;
	}

	if (bWantBlock && !bBlocking)
	{
		bBlocking = true;
		BlockTime = 0.f;
		Sfx(ERimeSfx::Swap, 0.5f, 0.7f);
	}
	else if (!bWantBlock)
	{
		bBlocking = false;
	}

	// Interact
	Focus = GameMode ? GameMode->FindInteractable(GetActorLocation(), InteractReach) : nullptr;
	if (Focus.IsValid() && PC->WasInputKeyJustPressed(EKeys::E))
	{
		Focus->Interact(this);
	}

	AnimateView(DeltaSeconds);
}

void ARimePlayer::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC)
	{
		return;
	}
	if (!bInputModeSet)
	{
		// Done here rather than BeginPlay: the pawn is not possessed yet at BeginPlay.
		bInputModeSet = true;
		PC->SetInputMode(FInputModeGameOnly());
		PC->bShowMouseCursor = false;
	}

	HitMarkerTime = FMath::Max(HitMarkerTime - DeltaSeconds, 0.f);
	HurtTime = FMath::Max(HurtTime - DeltaSeconds, 0.f);
	ParryFlash = FMath::Max(ParryFlash - DeltaSeconds, 0.f);

	if (bDead)
	{
		if (PC->WasInputKeyJustPressed(EKeys::Enter))
		{
			PC->RestartLevel();
		}
		return;
	}

	SwitchTimer = FMath::Max(SwitchTimer - DeltaSeconds, 0.f);

	// Regenerate after a few seconds out of harm.
	RegenDelay = FMath::Max(RegenDelay - DeltaSeconds, 0.f);
	if (RegenDelay <= 0.f && Health < MaxHealth)
	{
		Health = FMath::Min(Health + 30.f * DeltaSeconds, MaxHealth);
	}

	UpdateCombat(DeltaSeconds);
	HandleInput(PC, DeltaSeconds);

	// Footsteps
	const float GroundSpeed = GetCharacterMovement()->IsFalling() ? 0.f : GetVelocity().Size2D();
	if (GroundSpeed > 120.f)
	{
		StepAcc += GroundSpeed * DeltaSeconds;
		if (StepAcc > 230.f)
		{
			StepAcc = 0.f;
			Sfx(ERimeSfx::Footstep, 0.5f, FMath::FRandRange(0.85f, 1.15f));
		}
	}
}
