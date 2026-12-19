#include "RimePlayer.h"
#include "RimeEnemy.h"
#include "RimeGameMode.h"
#include "RimeInteractable.h"

#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "DrawDebugHelpers.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Materials/MaterialInstanceDynamic.h"

namespace
{
	const float WalkSpeed = 600.f;
	const float SprintSpeed = 880.f;
	const float LookSensitivity = 0.9f;
	const float InteractReach = 220.f;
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

	ViewModel = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ViewModel"));
	ViewModel->SetupAttachment(Camera);
	ViewModel->SetRelativeLocation(FVector(48.f, 20.f, -18.f));
	ViewModel->SetRelativeScale3D(FVector(0.55f, 0.07f, 0.09f));
	ViewModel->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	ViewModel->SetCastShadow(false);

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
		ViewModel->SetStaticMesh(GameMode->CubeMesh);
		ViewModelMaterial = GameMode->Tint(ViewModel, RimeWeapon(0).Color);
	}
	GiveWeapon(0);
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
	return Slots[0].Def == Def || Slots[1].Def == Def;
}

void ARimePlayer::GiveWeapon(int32 Def)
{
	int32 Slot = Current;
	if (!Slots[0].IsValid()) Slot = 0;
	else if (!Slots[1].IsValid()) Slot = 1;

	FRimeWeaponState& S = Slots[Slot];
	S = FRimeWeaponState();
	S.Def = Def;
	S.Mag = S.MagSize();
	S.Reserve = S.ReserveMax();
	Current = Slot;
	ReloadTimer = 0.f;
	RefreshViewModel();
}

void ARimePlayer::RefillWeapon(int32 Def)
{
	for (FRimeWeaponState& S : Slots)
	{
		if (S.Def == Def)
		{
			S.Mag = S.MagSize();
			S.Reserve = S.ReserveMax();
		}
	}
}

void ARimePlayer::RefillCurrent()
{
	RefillWeapon(Slots[Current].Def);
}

void ARimePlayer::ForgeCurrent()
{
	FRimeWeaponState& S = Slots[Current];
	S.bForged = true;
	S.Mag = S.MagSize();
	S.Reserve = S.ReserveMax();
	RefreshViewModel();
}

void ARimePlayer::SwitchTo(int32 Slot)
{
	if (Slot == Current || !Slots[Slot].IsValid())
	{
		return;
	}
	Current = Slot;
	ReloadTimer = 0.f;
	FireCooldown = FMath::Max(FireCooldown, 0.25f);
	RefreshViewModel();
}

void ARimePlayer::RefreshViewModel()
{
	if (ViewModelMaterial && Slots[Current].IsValid())
	{
		const FLinearColor C = RimeWeapon(Slots[Current].Def).Color;
		ViewModelMaterial->SetVectorParameterValue(TEXT("Color"), Slots[Current].bForged ? C * 5.f : C);
	}
}

// ---------------------------------------------------------------- combat

void ARimePlayer::ReceiveDamage(float Amount)
{
	if (bDead)
	{
		return;
	}
	Health -= Amount;
	RegenDelay = 4.f;
	HurtTime = 0.5f;
	if (Health <= 0.f)
	{
		Health = 0.f;
		bDead = true;
		GetCharacterMovement()->DisableMovement();
		ViewModel->SetVisibility(false);
		if (GameMode)
		{
			GameMode->OnPlayerDied();
		}
	}
}

void ARimePlayer::StartReload()
{
	FRimeWeaponState& S = Slots[Current];
	if (ReloadTimer > 0.f || !S.IsValid() || S.Mag >= S.MagSize() || S.Reserve <= 0)
	{
		return;
	}
	ReloadTimer = RimeWeapon(S.Def).ReloadTime;
}

void ARimePlayer::Fire()
{
	FRimeWeaponState& S = Slots[Current];
	if (!S.IsValid() || FireCooldown > 0.f || ReloadTimer > 0.f)
	{
		return;
	}
	if (S.Mag <= 0)
	{
		StartReload();
		return;
	}
	const FRimeWeaponDef& D = RimeWeapon(S.Def);
	--S.Mag;
	FireCooldown = D.FireInterval;
	Kick = FMath::Min(Kick + 6.f, 12.f);

	const FVector Start = Camera->GetComponentLocation();
	const FVector Fwd = Camera->GetForwardVector();
	const FVector Muzzle = ViewModel->GetComponentLocation() + Fwd * 30.f;
	const FColor TracerColor = (S.bForged ? D.Color * 2.f : D.Color).ToFColor(true);
	FCollisionQueryParams Q(SCENE_QUERY_STAT(RimeShot), false, this);

	for (int32 i = 0; i < D.Pellets; ++i)
	{
		const FVector Dir = FMath::VRandCone(Fwd, FMath::DegreesToRadians(FMath::Max(D.SpreadDeg, 0.01f)));
		const FVector End = Start + Dir * 20000.f;
		FHitResult Hit;
		const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility, Q);
		DrawDebugLine(GetWorld(), Muzzle, bHit ? Hit.ImpactPoint : End, TracerColor, false, 0.06f, 0, 1.5f);
		if (!bHit)
		{
			continue;
		}
		if (ARimeEnemy* Enemy = Cast<ARimeEnemy>(Hit.GetActor()))
		{
			// Upper quarter of the body counts as a weak-point hit.
			const bool bCrit = Hit.ImpactPoint.Z > Enemy->GetActorLocation().Z + Enemy->GetStats().HalfHeight * 0.5f;
			Enemy->ApplyHit(S.Damage() * (bCrit ? 1.5f : 1.f));
			AddPoints(10);
			HitMarkerTime = 0.12f;
		}
	}
	if (S.Mag <= 0)
	{
		StartReload();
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

	// Move
	const float Fwd = (PC->IsInputKeyDown(EKeys::W) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::S) ? 1.f : 0.f);
	const float Right = (PC->IsInputKeyDown(EKeys::D) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::A) ? 1.f : 0.f);
	const FRotator YawRot(0.f, Rot.Yaw, 0.f);
	AddMovementInput(YawRot.Vector(), Fwd);
	AddMovementInput(FRotationMatrix(YawRot).GetUnitAxis(EAxis::Y), Right);
	const bool bSprint = PC->IsInputKeyDown(EKeys::LeftShift) && Fwd > 0.f && ReloadTimer <= 0.f;
	GetCharacterMovement()->MaxWalkSpeed = bSprint ? SprintSpeed : WalkSpeed;
	if (PC->WasInputKeyJustPressed(EKeys::SpaceBar))
	{
		Jump();
	}

	// Weapons
	if (PC->WasInputKeyJustPressed(EKeys::One)) SwitchTo(0);
	if (PC->WasInputKeyJustPressed(EKeys::Two)) SwitchTo(1);
	if (PC->WasInputKeyJustPressed(EKeys::Q) || PC->WasInputKeyJustPressed(EKeys::MouseScrollUp) || PC->WasInputKeyJustPressed(EKeys::MouseScrollDown))
	{
		SwitchTo(1 - Current);
	}
	if (PC->WasInputKeyJustPressed(EKeys::R))
	{
		StartReload();
	}
	const bool bAuto = Slots[Current].IsValid() && RimeWeapon(Slots[Current].Def).bAuto;
	if (bAuto ? PC->IsInputKeyDown(EKeys::LeftMouseButton) : PC->WasInputKeyJustPressed(EKeys::LeftMouseButton))
	{
		Fire();
	}

	// Interact
	Focus = GameMode ? GameMode->FindInteractable(GetActorLocation(), InteractReach) : nullptr;
	if (Focus.IsValid() && PC->WasInputKeyJustPressed(EKeys::E))
	{
		Focus->Interact(this);
	}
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

	if (bDead)
	{
		if (PC->WasInputKeyJustPressed(EKeys::Enter))
		{
			PC->RestartLevel();
		}
		return;
	}

	FireCooldown = FMath::Max(FireCooldown - DeltaSeconds, 0.f);
	if (ReloadTimer > 0.f)
	{
		ReloadTimer -= DeltaSeconds;
		if (ReloadTimer <= 0.f)
		{
			FRimeWeaponState& S = Slots[Current];
			const int32 Take = FMath::Min(S.MagSize() - S.Mag, S.Reserve);
			S.Mag += Take;
			S.Reserve -= Take;
		}
	}

	// Regenerate after a few seconds out of harm.
	RegenDelay = FMath::Max(RegenDelay - DeltaSeconds, 0.f);
	if (RegenDelay <= 0.f && Health < MaxHealth)
	{
		Health = FMath::Min(Health + 30.f * DeltaSeconds, MaxHealth);
	}

	// Viewmodel recoil / reload dip.
	Kick = FMath::FInterpTo(Kick, 0.f, DeltaSeconds, 14.f);
	const float Dip = ReloadTimer > 0.f ? -14.f : 0.f;
	ViewModel->SetRelativeLocation(FVector(48.f - Kick, 20.f, -18.f + Dip));

	HandleInput(PC, DeltaSeconds);
}
