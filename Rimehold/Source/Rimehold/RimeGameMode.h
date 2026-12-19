#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "RimeTypes.h"
#include "RimeGameMode.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;
class AStaticMeshActor;
class ARimeEnemy;
class ARimeInteractable;

/** Builds the whole arena in code and runs the wave loop. */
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

	UMaterialInstanceDynamic* Tint(UStaticMeshComponent* Comp, const FLinearColor& Color) const;
	AStaticMeshActor* AddBlock(const FVector& Center, const FVector& Size, const FLinearColor& Color, bool bCollide = true, UStaticMesh* Mesh = nullptr);

	// Navigation helpers (rooms are convex, so door waypoints are enough).
	ERimeZone ZoneOf(const FVector& P) const;
	FVector GetMoveGoal(const FVector& From, const FVector& To) const;

	ARimeEnemy* SpawnEnemy(ERimeEnemyKind Kind, const FVector& Where);
	void OnEnemyKilled(ARimeEnemy* Enemy);
	void OnPlayerDied();
	void OpenWing(ERimeZone Zone);
	void RemoveInteractable(ARimeInteractable* I) { Interactables.Remove(I); }
	ARimeInteractable* FindInteractable(const FVector& From, float Reach) const;

	// HUD-facing state.
	int32 Wave = 0;
	int32 Kills = 0;
	int32 Alive = 0;
	int32 ToSpawn = 0;
	float Intermission = 6.f;
	bool bGameOver = false;
	FString Banner;
	float BannerTime = 0.f;
	TWeakObjectPtr<ARimeEnemy> Boss;

private:
	void BuildArena();
	void WallX(float X, float Y0, float Y1, const FLinearColor& C);
	void WallY(float Y, float X0, float X1, const FLinearColor& C);
	void AddLamp(const FVector& Where, const FLinearColor& Color, float Intensity, float Radius);
	ARimeInteractable* AddInteractable(ERimeInteractKind Kind, int32 Cost, int32 Param, const FVector& Center, const FVector& Size, const FLinearColor& Color);

	void StartWave();
	ERimeEnemyKind PickKind() const;
	FVector PickSpawn() const;
	void ShowBanner(const FString& Text, float Seconds = 4.f) { Banner = Text; BannerTime = Seconds; }

	UPROPERTY() TArray<TObjectPtr<ARimeInteractable>> Interactables;

	TArray<FVector> SpawnPoints[(int32)ERimeZone::Count];
	bool bZoneOpen[(int32)ERimeZone::Count] = { true, false, false, false };
	float SpawnTimer = 0.f;
	bool bBossPending = false;
	float HealthMul = 1.f;
	float SpeedMul = 1.f;
};
