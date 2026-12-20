#include "RimeProjectile.h"
#include "RimeGameMode.h"
#include "RimePlayer.h"

#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/ProjectileMovementComponent.h"

ARimeProjectile::ARimeProjectile()
{
	PrimaryActorTick.bCanEverTick = false;
	InitialLifeSpan = 6.f;

	Sphere = CreateDefaultSubobject<USphereComponent>(TEXT("Sphere"));
	Sphere->InitSphereRadius(18.f);
	Sphere->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
	Sphere->SetCollisionObjectType(ECC_WorldDynamic);
	Sphere->SetCollisionResponseToAllChannels(ECR_Ignore);
	Sphere->SetCollisionResponseToChannel(ECC_Pawn, ECR_Overlap);
	Sphere->SetCollisionResponseToChannel(ECC_WorldStatic, ECR_Block);
	Sphere->SetGenerateOverlapEvents(true);
	RootComponent = Sphere;

	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	Mesh->SetupAttachment(Sphere);
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Mesh->SetRelativeScale3D(FVector(0.36f));
	Mesh->SetCastShadow(false);

	Movement = CreateDefaultSubobject<UProjectileMovementComponent>(TEXT("Movement"));
	Movement->UpdatedComponent = Sphere;
	Movement->ProjectileGravityScale = 0.f;
	Movement->InitialSpeed = 0.f;
	Movement->MaxSpeed = 5000.f;

	Sphere->OnComponentBeginOverlap.AddDynamic(this, &ARimeProjectile::OnOverlap);
	Movement->OnProjectileStop.AddDynamic(this, &ARimeProjectile::OnStop);
}

void ARimeProjectile::Launch(ARimeGameMode* GameMode, const FVector& Dir, float Speed, float InDamage, const FLinearColor& Color)
{
	Damage = InDamage;
	if (GameMode)
	{
		Mesh->SetStaticMesh(GameMode->SphereMesh);
		GameMode->TintGlow(Mesh, Color);
	}
	Movement->Velocity = Dir.GetSafeNormal() * Speed;
}

void ARimeProjectile::OnOverlap(UPrimitiveComponent*, AActor* OtherActor, UPrimitiveComponent*, int32, bool, const FHitResult&)
{
	if (ARimePlayer* Player = Cast<ARimePlayer>(OtherActor))
	{
		Player->ReceiveHit(Damage, this, false);
		Destroy();
	}
}

void ARimeProjectile::OnStop(const FHitResult&)
{
	Destroy();
}
