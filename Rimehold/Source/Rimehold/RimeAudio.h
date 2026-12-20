#pragma once

#include "CoreMinimal.h"

constexpr int32 RimeSampleRate = 32000;

/** Synthesises every sound effect as 16-bit mono PCM. Index with (int32)ERimeSfx. */
void RimeBuildSfx(TArray<TArray<uint8>>& OutPcm, TArray<float>& OutDuration);
