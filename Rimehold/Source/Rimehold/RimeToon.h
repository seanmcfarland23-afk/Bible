#pragma once

#include "CoreMinimal.h"

class UMaterialInterface;

/**
 * Materials generated in code so the project needs no material assets.
 * Both return nullptr outside the editor (or if RIME_GENERATED_MATERIALS is 0),
 * and every caller falls back to the engine's basic lit material.
 */
UMaterialInterface* RimeMakeGlowMaterial(UObject* Outer);      // unlit, emissive "Color" parameter
UMaterialInterface* RimeMakeToonPostMaterial(UObject* Outer);  // ink outlines + banded shading
