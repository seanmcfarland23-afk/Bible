#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "RimeTypes.h"
#include "RimePlayer.generated.h"

class UCameraComponent;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;
class ARimeGameMode;
class ARimeInteractable;

/** First-person vigil-keeper. Input is polled directly so no input assets are needed. */
UCLASS()
class ARimePlayer : public ACharacter
{
	GENERATED_BODY()

public:
	ARimePlayer();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void ReceiveDamage(float Amount);
	void AddPoints(int32 Amount) { Points += Amount; }
	bool SpendPoints(int32 Cost);

	bool HasWeapon(int32 Def) const;
	void GiveWeapon(int32 Def);
	void RefillWeapon(int32 Def);
	void RefillCurrent();
	bool CanForgeCurrent() const { return Slots[Current].IsValid() && !Slots[Current].bForged; }
	void ForgeCurrent();

	bool IsDead() const { return bDead; }
	const FRimeWeaponState& GetWeapon() const { return Slots[Current]; }
	ARimeInteractable* GetFocus() const { return Focus.Get(); }

	// HUD-facing state.
	float Health = 100.f;
	float MaxHealth = 100.f;
	int32 Points = 500;
	float ReloadTimer = 0.f;
	float HitMarkerTime = 0.f;
	float HurtTime = 0.f;

private:
	void HandleInput(class APlayerController* PC, float DeltaSeconds);
	void Fire();
	void StartReload();
	void SwitchTo(int32 Slot);
	void RefreshViewModel();

	UPROPERTY() TObjectPtr<UCameraComponent> Camera;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> ViewModel;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> ViewModelMaterial;
	UPROPERTY() TObjectPtr<ARimeGameMode> GameMode;

	TWeakObjectPtr<ARimeInteractable> Focus;
	FRimeWeaponState Slots[2];
	int32 Current = 0;
	float FireCooldown = 0.f;
	float RegenDelay = 0.f;
	float Kick = 0.f;
	bool bDead = false;
	bool bInputModeSet = false;
};
