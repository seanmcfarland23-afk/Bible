#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "RimeTypes.h"
#include "RimeGameMode.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UInstancedStaticMeshComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;
class UPointLightComponent;
class UExponentialHeightFogComponent;
class UAudioComponent;
class USoundBase;
class AStaticMeshActor;
class ADirectionalLight;
class ARimeEnemy;
class ARimeInteractable;

enum class ERimeAnim : uint8 { Bob, Spin, SwayPitch, SwayRoll, Wisp, Orbit, Drift, Flame, Flap };

struct FRimeAnimProp
{
	TWeakObjectPtr<AActor> Actor;
	ERimeAnim Anim = ERimeAnim::Bob;
	FVector BaseLoc = FVector::ZeroVector;
	FRotator BaseRot = FRotator::ZeroRotator;
	FVector BaseScale = FVector::OneVector;
	float Phase = 0.f;
	float Rate = 1.f;
	float Amp = 0.f;
};

struct FRimeFlicker
{
	TWeakObjectPtr<UPointLightComponent> Lamp;
	float Base = 0.f;
	float Phase = 0.f;
};

struct FRimeEmitter
{
	FVector Loc = FVector::ZeroVector;
	FLinearColor Color = FLinearColor::White;
	float Rate = 1.f;
	float Acc = 0.f;
	float Size = 10.f;
	float Rise = 100.f;
};

struct FRimeLiveSound
{
	TWeakObjectPtr<UAudioComponent> Comp;
	float TimeLeft = 0.f;
};

/** Builds the whole world in code (arena, dressing, sky), and runs waves, ambience and audio. */
UCLASS()
class ARimeGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARimeGameMode();

	virtual void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) override;
	virtual void Tick(float DeltaSeconds) override;

	// Shared engine primitives (hard refs so they cook).
	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> SphereMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> ConeMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> CylinderMesh;
	UPROPERTY() TObjectPtr<UMaterialInterface> BaseMaterial;
	UPROPERTY() TObjectPtr<UMaterialInterface> GlowMaterial;    // generated; may be null
	UPROPERTY() TObjectPtr<UMaterialInterface> ToonMaterial;    // generated; may be null

	/**
	 * Optional real sounds. Make a Blueprint child of this class, fill entries in the order of
	 * ERimeSfx, and any filled entry replaces the synthesised sound of that index.
	 */
	UPROPERTY(EditAnywhere, Category = "Rimehold")
	TArray<TObjectPtr<USoundBase>> SoundOverrides;

	UMaterialInstanceDynamic* Tint(UStaticMeshComponent* Comp, const FLinearColor& Color) const;
	UMaterialInstanceDynamic* TintGlow(UStaticMeshComponent* Comp, const FLinearColor& Color) const;
	AStaticMeshActor* AddBlock(const FVector& Center, const FVector& Size, const FLinearColor& Color, bool bCollide = true,
		UStaticMesh* Mesh = nullptr, const FRotator& Rot = FRotator::ZeroRotator, bool bGlow = false);

	void Burst(const FVector& Where, const FLinearColor& Color, int32 Count, float Speed, float Size, float Life, float Fall = 700.f, bool bGlow = true);
	void PlaySfx(ERimeSfx Id, float Volume = 1.f, float Pitch = 1.f);
	void PlaySfxAt(ERimeSfx Id, const FVector& Where, float Volume = 1.f, float Pitch = 1.f);

	// Navigation helpers (rooms are convex, so door waypoints are enough).
	ERimeZone ZoneOf(const FVector& P) const;
	FVector GetMoveGoal(const FVector& From, const FVector& To) const;

	ARimeEnemy* SpawnEnemy(ERimeEnemyKind Kind, const FVector& Where);
	void OnEnemyKilled(ARimeEnemy* Enemy);
	void OnPlayerDied();
	void OpenWing(ERimeZone Zone);
	void RemoveInteractable(ARimeInteractable* I) { Interactables.Remove(I); }
	ARimeInteractable* FindInteractable(const FVector& From, float Reach) const;
	FString GetClockText() const;

	// HUD-facing state.
	int32 Wave = 0;
	int32 Kills = 0;
	int32 Alive = 0;
	int32 ToSpawn = 0;
	int32 LiveFX = 0;
	float Intermission = 6.f;
	bool bGameOver = false;
	FString Banner;
	float BannerTime = 0.f;
	TWeakObjectPtr<ARimeEnemy> Boss;

private:
	// World building (RimeGameMode.cpp)
	void BuildArena();
	void WallX(float X, float Y0, float Y1, const FLinearColor& C);
	void WallY(float Y, float X0, float X1, const FLinearColor& C);
	ARimeInteractable* AddInteractable(ERimeInteractKind Kind, int32 Cost, int32 Param, const FVector& Center, const FVector& Size, const FLinearColor& Color);

	// Dressing, sky and ambience (RimeWorld.cpp)
	void BuildDressing();
	void BuildSky();
	void UpdateSky(float DeltaSeconds);
	void UpdateProps(float DeltaSeconds);
	void UpdateAudio(float DeltaSeconds);
	FVector ViewLocation() const;
	void Attach(AActor* Child, AActor* Parent) const;
	void AddProp(AActor* Target, ERimeAnim Anim, float Rate, float Amp);
	UPointLightComponent* AddLight(const FVector& Where, const FLinearColor& Color, float Intensity, float Radius, bool bFlicker);
	void AddBrazier(const FVector& Where, const FLinearColor& Color, float Intensity, float Radius);
	void AddCloth(const FVector& Center, bool bFaceX, const FLinearColor& Color);
	void AddCrystal(const FVector& Where, const FLinearColor& Color, float Size, float LightRadius);
	void AddMushroom(const FVector& Where, const FLinearColor& Color, float Size);
	void AddIcicles(const FVector& Center, bool bAlongX, float Span, int32 Count);

	// Waves
	void StartWave();
	ERimeEnemyKind PickKind() const;
	FVector PickSpawn() const;
	void ShowBanner(const FString& Text, float Seconds = 4.f) { Banner = Text; BannerTime = Seconds; }

	UPROPERTY() TArray<TObjectPtr<ARimeInteractable>> Interactables;
	UPROPERTY() TObjectPtr<ADirectionalLight> SunActor;
	UPROPERTY() TObjectPtr<ADirectionalLight> MoonActor;
	UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> FogComp;
	UPROPERTY() TObjectPtr<AStaticMeshActor> SkyRoot;
	UPROPERTY() TObjectPtr<AStaticMeshActor> MoonBody;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> StarField;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> StarMaterial;
	UPROPERTY() TArray<TObjectPtr<AStaticMeshActor>> SnowFlakes;

	TArray<FRimeAnimProp> AnimProps;
	TArray<FRimeFlicker> Flickers;
	TArray<FRimeEmitter> Emitters;
	TArray<FRimeLiveSound> LiveSounds;
	TArray<TArray<uint8>> SfxPcm;
	TArray<float> SfxDuration;
	TArray<float> SfxLastPlayed;

	float DayTime = 0.08f;       // 0 = sunrise, 0.25 = noon, 0.5 = sunset, 0.75 = midnight
	float WorldTime = 0.f;
	float WindTimer = 0.f;

	TArray<FVector> SpawnPoints[(int32)ERimeZone::Count];
	bool bZoneOpen[(int32)ERimeZone::Count] = { true, false, false, false };
	float SpawnTimer = 0.f;
	bool bBossPending = false;
	float HealthMul = 1.f;
	float SpeedMul = 1.f;
};
