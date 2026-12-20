#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "RimeTypes.h"
#include "RimePlayer.generated.h"

class UCameraComponent;
class UStaticMesh;
class UStaticMeshComponent;
class UPointLightComponent;
class ARimeGameMode;
class ARimeInteractable;

/**
 * First-person vigil-keeper. Input is polled directly so no input assets are needed.
 * Weapon models are built from primitives and animated in code (RimePlayerView.cpp).
 */
UCLASS()
class ARimePlayer : public ACharacter
{
	GENERATED_BODY()

public:
	ARimePlayer();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void Landed(const FHitResult& Hit) override;

	/** Unblockable damage (shockwaves and the like). */
	void ReceiveDamage(float Amount);
	/** Damage from a blow or bolt; the shield can block or parry it. */
	void ReceiveHit(float Amount, AActor* Source, bool bMelee);
	void OnDealtHit(int32 Reward = 10);

	void AddPoints(int32 Amount) { Points += Amount; }
	bool SpendPoints(int32 Cost);

	bool HasWeapon(int32 Def) const;
	void GiveWeapon(int32 Def);
	void RefillWeapon(int32 Def);
	bool RefillAll();
	bool CanForgeCurrent() const { return Slots[Current].IsValid() && !Slots[Current].bForged; }
	void ForgeCurrent();

	bool IsDead() const { return bDead; }
	const FRimeWeaponState& GetWeapon() const { return Slots[Current]; }
	const FRimeWeaponState& GetSlot(int32 Index) const { return Slots[FMath::Clamp(Index, 0, RimeSlotCount - 1)]; }
	int32 GetCurrentSlot() const { return Current; }
	ARimeInteractable* GetFocus() const { return Focus.Get(); }

	// HUD-facing state.
	float Health = 100.f;
	float MaxHealth = 100.f;
	float Mana = 100.f;
	int32 Points = 500;
	float Draw = 0.f;             // bow draw, 0..1
	float ReloadTimer = 0.f;      // crossbow
	float HitMarkerTime = 0.f;
	float HurtTime = 0.f;
	float ParryFlash = 0.f;
	bool bBlocking = false;
	bool bBoltLoaded = true;

private:
	// --- gameplay (RimePlayer.cpp) ---
	void HandleInput(class APlayerController* PC, float DeltaSeconds);
	void UpdateCombat(float DeltaSeconds);
	void StartMelee(float Duration, float HitAt);
	void MeleeStrike();
	void ReleaseBow();
	void FireCrossbow();
	void LaunchShot(int32 ShotKind, const FVector& From, float Speed, float Power);
	void SwitchTo(int32 Slot);
	void Sfx(ERimeSfx Id, float Volume = 1.f, float Pitch = 1.f);

	// --- first-person models and animation (RimePlayerView.cpp) ---
	USceneComponent* ViewNode(USceneComponent* Parent, const FVector& Loc, const FRotator& Rot = FRotator::ZeroRotator);
	UStaticMeshComponent* ViewPart(USceneComponent* Parent, UStaticMesh* InMesh, const FVector& Loc, const FRotator& Rot, const FVector& Size, const FLinearColor& Color, bool bGlow = false);
	void BuildViewModels();
	void RefreshViewModel();
	void AnimateView(float DeltaSeconds);
	void AnimateDagger(float Now);
	void AnimateSword(float DeltaSeconds);
	void AnimateBow(float Now);
	void AnimateCrossbow();
	void AnimateStaff(float Now);

	UPROPERTY() TObjectPtr<UCameraComponent> Camera;
	UPROPERTY() TObjectPtr<ARimeGameMode> GameMode;
	UPROPERTY() TObjectPtr<USceneComponent> ViewRoot;
	UPROPERTY() TObjectPtr<USceneComponent> WeaponRoots[5];
	UPROPERTY() TObjectPtr<USceneComponent> SwordNode;
	UPROPERTY() TObjectPtr<USceneComponent> ShieldNode;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> BowLimbs[4];
	UPROPERTY() TObjectPtr<UStaticMeshComponent> BowStrings[2];
	UPROPERTY() TObjectPtr<USceneComponent> BowArrow;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> BowHand;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> XbowProd[2];
	UPROPERTY() TObjectPtr<UStaticMeshComponent> XbowStrings[2];
	UPROPERTY() TObjectPtr<USceneComponent> XbowBolt;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> StaffOrb;
	UPROPERTY() TObjectPtr<UPointLightComponent> StaffLight;

	TWeakObjectPtr<ARimeInteractable> Focus;
	FRimeWeaponState Slots[RimeSlotCount];
	int32 Current = 0;

	// Combat timers. Negative means "not happening".
	float MeleeTime = -1.f;
	float MeleeDuration = 0.3f;
	float MeleeHitAt = 0.1f;
	bool bMeleeHitDone = false;
	bool bSwingMirror = false;
	float CastTime = -1.f;
	bool bCastDone = false;
	float BlockTime = 0.f;
	bool bDrawing = false;
	float NockTimer = 0.f;
	float ReleaseAge = 10.f;
	float ManaDelay = 0.f;
	float SwitchTimer = 0.f;
	float RegenDelay = 0.f;

	// View animation.
	float Kick = 0.f;
	float BobPhase = 0.f;
	float BobBlend = 0.f;
	float SwayYaw = 0.f;
	float SwayPitch = 0.f;
	float LandDip = 0.f;
	float BlockBlend = 0.f;
	float StepAcc = 0.f;

	bool bDead = false;
	bool bInputModeSet = false;
};
