#include "RimeAudio.h"
#include "RimeTypes.h"

// A tiny additive/noise synth. To use real recordings later, see ARimeGameMode::PlaySfx.

namespace
{
	const float SynRate = (float)RimeSampleRate;
	const float SynTwoPi = 6.2831853f;

	struct FSynBuf
	{
		TArray<float> S;
		explicit FSynBuf(float Sec) { S.SetNumZeroed(FMath::CeilToInt(Sec * SynRate)); }
		float Seconds() const { return S.Num() / SynRate; }
	};

	FRandomStream& SynRng()
	{
		static FRandomStream Stream(90210);
		return Stream;
	}

	// Linear attack, exponential decay, 8 ms release so nothing clicks.
	float SynEnv(float T, float Dur, float Attack, float Decay)
	{
		if (T < 0.f || T > Dur)
		{
			return 0.f;
		}
		const float A = Attack > 0.f ? FMath::Min(T / Attack, 1.f) : 1.f;
		const float R = FMath::Min((Dur - T) / 0.008f, 1.f);
		return A * FMath::Exp(-Decay * T) * R;
	}

	// Shape: 0 sine, 1 saw, 2 square, 3 triangle. Frequency sweeps exponentially F0 -> F1.
	void SynTone(FSynBuf& B, float Start, float Dur, float F0, float F1, float Amp, int32 Shape, float Attack, float Decay, float VibHz = 0.f, float VibDepth = 0.f)
	{
		const int32 I0 = FMath::FloorToInt(Start * SynRate);
		const int32 N = FMath::FloorToInt(Dur * SynRate);
		float Ph = 0.f;
		for (int32 i = 0; i < N; ++i)
		{
			const int32 Ix = I0 + i;
			if (Ix >= B.S.Num())
			{
				break;
			}
			const float T = i / SynRate;
			float F = F0 * FMath::Pow(F1 / F0, T / Dur);
			F *= 1.f + VibDepth * FMath::Sin(SynTwoPi * VibHz * T);
			Ph += F / SynRate;
			Ph -= FMath::FloorToFloat(Ph);
			float V = 0.f;
			switch (Shape)
			{
			case 1: V = 2.f * Ph - 1.f; break;
			case 2: V = Ph < 0.5f ? 1.f : -1.f; break;
			case 3: V = 4.f * FMath::Abs(Ph - 0.5f) - 1.f; break;
			default: V = FMath::Sin(SynTwoPi * Ph); break;
			}
			B.S[Ix] += V * Amp * SynEnv(T, Dur, Attack, Decay);
		}
	}

	// Filtered noise; cutoff sweeps Cut0 -> Cut1. bHigh keeps what the low-pass removes.
	void SynNoise(FSynBuf& B, float Start, float Dur, float Amp, float Cut0, float Cut1, float Attack, float Decay, bool bHigh = false)
	{
		const int32 I0 = FMath::FloorToInt(Start * SynRate);
		const int32 N = FMath::FloorToInt(Dur * SynRate);
		float LP = 0.f;
		for (int32 i = 0; i < N; ++i)
		{
			const int32 Ix = I0 + i;
			if (Ix >= B.S.Num())
			{
				break;
			}
			const float T = i / SynRate;
			const float X = SynRng().FRandRange(-1.f, 1.f);
			const float Fc = Cut0 * FMath::Pow(Cut1 / Cut0, T / Dur);
			const float K = 1.f - FMath::Exp(-SynTwoPi * Fc / SynRate);
			LP += K * (X - LP);
			B.S[Ix] += (bHigh ? X - LP : LP) * Amp * SynEnv(T, Dur, Attack, Decay);
		}
	}

	void SynFinish(const FSynBuf& B, float Gain, TArray<uint8>& OutPcm, float& OutDur)
	{
		float Peak = 0.0001f;
		for (float V : B.S)
		{
			Peak = FMath::Max(Peak, FMath::Abs(V));
		}
		const float Scale = Gain / Peak;
		OutPcm.SetNumUninitialized(B.S.Num() * 2);
		for (int32 i = 0; i < B.S.Num(); ++i)
		{
			const int16 Q = (int16)FMath::Clamp(FMath::RoundToInt(B.S[i] * Scale * 32767.f), -32767, 32767);
			OutPcm[i * 2] = (uint8)(Q & 0xFF);
			OutPcm[i * 2 + 1] = (uint8)((Q >> 8) & 0xFF);
		}
		OutDur = B.Seconds();
	}
}

void RimeBuildSfx(TArray<TArray<uint8>>& OutPcm, TArray<float>& OutDuration)
{
	const int32 Count = (int32)ERimeSfx::Count;
	OutPcm.SetNum(Count);
	OutDuration.Init(0.f, Count);

	auto Put = [&OutPcm, &OutDuration](ERimeSfx Id, const FSynBuf& B, float Gain)
	{
		SynFinish(B, Gain, OutPcm[(int32)Id], OutDuration[(int32)Id]);
	};

	{ FSynBuf B(0.16f); SynNoise(B, 0.f, 0.16f, 1.f, 2500.f, 6500.f, 0.02f, 14.f); Put(ERimeSfx::DaggerSwing, B, 0.5f); }
	{ FSynBuf B(0.30f); SynNoise(B, 0.f, 0.30f, 1.f, 600.f, 3000.f, 0.07f, 7.f); SynTone(B, 0.f, 0.30f, 180.f, 90.f, 0.2f, 0, 0.05f, 8.f); Put(ERimeSfx::SwordSwing, B, 0.6f); }
	{ FSynBuf B(0.22f); SynNoise(B, 0.f, 0.2f, 1.f, 1800.f, 300.f, 0.002f, 22.f); SynTone(B, 0.f, 0.2f, 140.f, 60.f, 0.8f, 0, 0.002f, 18.f); Put(ERimeSfx::MeleeHit, B, 0.8f); }
	{ FSynBuf B(0.26f); SynTone(B, 0.f, 0.25f, 220.f, 110.f, 0.9f, 0, 0.001f, 16.f); SynNoise(B, 0.f, 0.2f, 0.5f, 900.f, 400.f, 0.001f, 25.f); SynTone(B, 0.f, 0.12f, 330.f, 300.f, 0.15f, 2, 0.001f, 30.f); Put(ERimeSfx::Block, B, 0.8f); }
	{
		FSynBuf B(0.8f);
		SynTone(B, 0.f, 0.8f, 1245.f, 1240.f, 0.6f, 0, 0.001f, 6.f);
		SynTone(B, 0.f, 0.8f, 1867.f, 1860.f, 0.5f, 0, 0.001f, 7.f);
		SynTone(B, 0.f, 0.7f, 2489.f, 2480.f, 0.4f, 0, 0.001f, 9.f);
		SynTone(B, 0.f, 0.5f, 3320.f, 3300.f, 0.3f, 0, 0.001f, 12.f);
		SynNoise(B, 0.f, 0.05f, 0.8f, 6000.f, 3000.f, 0.001f, 60.f, true);
		Put(ERimeSfx::Parry, B, 0.9f);
	}
	{ FSynBuf B(0.6f); SynTone(B, 0.f, 0.6f, 70.f, 96.f, 0.5f, 1, 0.1f, 1.f, 18.f, 0.3f); SynNoise(B, 0.f, 0.6f, 0.15f, 1200.f, 1500.f, 0.1f, 1.f); Put(ERimeSfx::BowDraw, B, 0.3f); }
	{ FSynBuf B(0.36f); SynTone(B, 0.f, 0.35f, 220.f, 110.f, 0.8f, 3, 0.001f, 16.f, 60.f, 0.05f); SynNoise(B, 0.f, 0.3f, 0.6f, 3000.f, 800.f, 0.002f, 18.f); Put(ERimeSfx::BowRelease, B, 0.75f); }
	{ FSynBuf B(0.2f); SynNoise(B, 0.f, 0.18f, 0.9f, 1200.f, 250.f, 0.001f, 28.f); SynTone(B, 0.f, 0.18f, 300.f, 120.f, 0.5f, 3, 0.001f, 25.f); Put(ERimeSfx::ArrowHit, B, 0.7f); }
	{ FSynBuf B(0.32f); SynTone(B, 0.f, 0.3f, 150.f, 70.f, 0.5f, 2, 0.001f, 20.f); SynNoise(B, 0.f, 0.3f, 1.f, 4000.f, 700.f, 0.001f, 22.f); SynNoise(B, 0.f, 0.02f, 0.8f, 8000.f, 5000.f, 0.f, 80.f, true); Put(ERimeSfx::CrossbowFire, B, 0.85f); }
	{
		FSynBuf B(1.0f);
		for (int32 i = 0; i < 6; ++i)
		{
			const float T = 0.12f + i * 0.1f;
			SynNoise(B, T, 0.03f, 0.6f, 6000.f, 3000.f, 0.f, 80.f, true);
			SynTone(B, T, 0.02f, 900.f + i * 40.f, 800.f, 0.2f, 2, 0.f, 60.f);
		}
		SynNoise(B, 0.8f, 0.12f, 1.f, 2500.f, 500.f, 0.001f, 30.f);
		SynTone(B, 0.8f, 0.1f, 260.f, 140.f, 0.6f, 2, 0.001f, 30.f);
		Put(ERimeSfx::CrossbowCrank, B, 0.5f);
	}
	{ FSynBuf B(0.5f); SynNoise(B, 0.f, 0.5f, 0.8f, 400.f, 3500.f, 0.12f, 5.f); SynTone(B, 0.f, 0.5f, 110.f, 330.f, 0.5f, 0, 0.1f, 5.f); Put(ERimeSfx::FireCast, B, 0.7f); }
	{ FSynBuf B(0.9f); SynNoise(B, 0.f, 0.9f, 1.f, 900.f, 80.f, 0.004f, 5.f); SynTone(B, 0.f, 0.9f, 80.f, 35.f, 1.f, 0, 0.004f, 5.f); SynNoise(B, 0.f, 0.4f, 0.4f, 3000.f, 500.f, 0.002f, 12.f); Put(ERimeSfx::Explosion, B, 0.95f); }
	{ FSynBuf B(0.15f); SynTone(B, 0.f, 0.14f, 420.f, 200.f, 0.5f, 1, 0.001f, 22.f); SynNoise(B, 0.f, 0.12f, 0.6f, 2500.f, 600.f, 0.001f, 30.f); Put(ERimeSfx::EnemyHit, B, 0.55f); }
	{ FSynBuf B(0.5f); SynTone(B, 0.f, 0.5f, 300.f, 60.f, 0.6f, 1, 0.005f, 6.f, 25.f, 0.2f); SynNoise(B, 0.f, 0.5f, 0.6f, 2000.f, 200.f, 0.005f, 8.f); Put(ERimeSfx::EnemyDie, B, 0.7f); }
	{ FSynBuf B(0.4f); SynTone(B, 0.f, 0.4f, 90.f, 70.f, 0.7f, 1, 0.08f, 4.f, 30.f, 0.25f); SynNoise(B, 0.f, 0.4f, 0.3f, 500.f, 300.f, 0.08f, 4.f); Put(ERimeSfx::EnemyGrowl, B, 0.55f); }
	{ FSynBuf B(0.36f); SynNoise(B, 0.f, 0.35f, 0.7f, 6000.f, 2000.f, 0.001f, 14.f, true); SynNoise(B, 0.08f, 0.03f, 0.9f, 7000.f, 4000.f, 0.f, 70.f, true); SynNoise(B, 0.17f, 0.03f, 0.7f, 7000.f, 4000.f, 0.f, 70.f, true); Put(ERimeSfx::EnemySpawn, B, 0.4f); }
	{ FSynBuf B(0.3f); SynTone(B, 0.f, 0.3f, 900.f, 300.f, 0.5f, 0, 0.005f, 8.f, 40.f, 0.1f); Put(ERimeSfx::EnemyBolt, B, 0.45f); }
	{ FSynBuf B(0.3f); SynTone(B, 0.f, 0.3f, 120.f, 50.f, 1.f, 0, 0.002f, 12.f); SynNoise(B, 0.f, 0.25f, 0.5f, 700.f, 200.f, 0.002f, 14.f); Put(ERimeSfx::PlayerHurt, B, 0.9f); }
	{ FSynBuf B(0.5f); SynTone(B, 0.f, 0.25f, 660.f, 660.f, 0.6f, 0, 0.003f, 10.f); SynTone(B, 0.1f, 0.25f, 880.f, 880.f, 0.6f, 0, 0.003f, 10.f); SynTone(B, 0.2f, 0.3f, 1320.f, 1320.f, 0.5f, 3, 0.003f, 9.f); Put(ERimeSfx::Buy, B, 0.6f); }
	{ FSynBuf B(0.25f); SynTone(B, 0.f, 0.25f, 140.f, 110.f, 0.5f, 2, 0.005f, 6.f); Put(ERimeSfx::Deny, B, 0.4f); }
	{
		FSynBuf B(1.0f);
		SynNoise(B, 0.f, 1.0f, 1.f, 7000.f, 1500.f, 0.001f, 5.f, true);
		SynTone(B, 0.f, 0.3f, 90.f, 45.f, 0.9f, 0, 0.002f, 12.f);
		for (int32 i = 0; i < 9; ++i)
		{
			const float T = SynRng().FRandRange(0.02f, 0.55f);
			const float F = SynRng().FRandRange(1500.f, 4200.f);
			SynTone(B, T, 0.3f, F, F * 0.98f, 0.35f, 0, 0.001f, 20.f);
		}
		Put(ERimeSfx::GateBreak, B, 0.85f);
	}
	{ FSynBuf B(1.6f); SynTone(B, 0.f, 1.6f, 110.f, 110.f, 0.35f, 1, 0.25f, 1.2f); SynTone(B, 0.f, 1.6f, 110.7f, 110.7f, 0.35f, 1, 0.25f, 1.2f); SynTone(B, 0.f, 1.6f, 165.f, 165.f, 0.25f, 1, 0.3f, 1.4f); SynTone(B, 0.f, 1.6f, 55.f, 55.f, 0.5f, 3, 0.2f, 1.f); Put(ERimeSfx::WaveHorn, B, 0.5f); }
	{
		FSynBuf B(2.6f);
		const float Partials[] = { 196.f, 392.f, 466.f, 587.f, 792.f, 1175.f };
		const float Decays[] = { 1.2f, 1.6f, 2.2f, 2.8f, 3.4f, 4.5f };
		for (int32 i = 0; i < 6; ++i)
		{
			SynTone(B, 0.f, 2.6f, Partials[i], Partials[i], 0.6f / (1.f + i * 0.5f), 0, 0.002f, Decays[i]);
		}
		SynNoise(B, 0.f, 0.04f, 0.5f, 3000.f, 1000.f, 0.f, 60.f);
		Put(ERimeSfx::Bell, B, 0.55f);
	}
	{ FSynBuf B(1.4f); SynTone(B, 0.f, 1.4f, 55.f, 40.f, 0.8f, 1, 0.1f, 1.5f, 22.f, 0.3f); SynTone(B, 0.f, 1.4f, 82.f, 60.f, 0.5f, 1, 0.1f, 1.5f, 27.f, 0.3f); SynNoise(B, 0.f, 1.4f, 0.5f, 600.f, 200.f, 0.1f, 2.f); Put(ERimeSfx::BossRoar, B, 0.9f); }
	{ FSynBuf B(1.1f); SynTone(B, 0.f, 1.1f, 60.f, 25.f, 1.f, 0, 0.003f, 4.f); SynNoise(B, 0.f, 1.1f, 1.f, 600.f, 60.f, 0.003f, 4.f); Put(ERimeSfx::BossSlam, B, 0.95f); }
	{ FSynBuf B(0.12f); SynNoise(B, 0.f, 0.12f, 0.8f, 700.f, 200.f, 0.002f, 35.f); SynTone(B, 0.f, 0.1f, 90.f, 60.f, 0.4f, 0, 0.002f, 30.f); Put(ERimeSfx::Footstep, B, 0.35f); }
	{ FSynBuf B(0.15f); SynNoise(B, 0.f, 0.15f, 0.4f, 800.f, 2500.f, 0.03f, 15.f); Put(ERimeSfx::Jump, B, 0.3f); }
	{ FSynBuf B(0.18f); SynNoise(B, 0.f, 0.18f, 1.f, 500.f, 120.f, 0.002f, 22.f); SynTone(B, 0.f, 0.15f, 70.f, 45.f, 0.6f, 0, 0.002f, 20.f); Put(ERimeSfx::Land, B, 0.5f); }
	{ FSynBuf B(0.15f); SynNoise(B, 0.f, 0.15f, 0.5f, 3000.f, 1200.f, 0.01f, 20.f); SynTone(B, 0.f, 0.12f, 500.f, 700.f, 0.15f, 3, 0.01f, 18.f); Put(ERimeSfx::Swap, B, 0.35f); }
	{ FSynBuf B(1.2f); SynTone(B, 0.f, 1.2f, 440.f, 880.f, 0.4f, 0, 0.3f, 2.f); SynTone(B, 0.f, 1.2f, 660.f, 1320.f, 0.3f, 0, 0.3f, 2.f); SynTone(B, 0.f, 1.2f, 880.f, 1760.f, 0.25f, 3, 0.3f, 2.f); SynNoise(B, 0.f, 1.2f, 0.2f, 5000.f, 8000.f, 0.3f, 2.f, true); Put(ERimeSfx::Forge, B, 0.6f); }
	{
		// Wind bed: slowly breathing filtered noise with faded ends so repeats overlap cleanly.
		FSynBuf B(8.f);
		float LP = 0.f;
		const int32 N = B.S.Num();
		for (int32 i = 0; i < N; ++i)
		{
			const float T = i / SynRate;
			const float Gust = 0.55f + 0.3f * FMath::Sin(T * 0.9f) + 0.15f * FMath::Sin(T * 2.3f + 1.f);
			const float Fc = 250.f + 450.f * Gust;
			const float K = 1.f - FMath::Exp(-SynTwoPi * Fc / SynRate);
			LP += K * (SynRng().FRandRange(-1.f, 1.f) - LP);
			const float Fade = FMath::Min3(T / 1.f, (8.f - T) / 1.f, 1.f);
			B.S[i] = LP * Gust * Fade;
		}
		Put(ERimeSfx::Wind, B, 0.5f);
	}
}
