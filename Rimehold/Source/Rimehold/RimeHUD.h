#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "RimeHUD.generated.h"

/** Canvas-drawn HUD: no UMG assets required. */
UCLASS()
class ARimeHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

private:
	void Centered(const FString& Text, const FLinearColor& Color, float Y, float Scale);
};
