#include "RimeToon.h"

// Set to 0 if this file gives compile trouble on your engine version: the game still runs,
// just without glow materials, stars and ink outlines.
#define RIME_GENERATED_MATERIALS 1

// Set to 0 to keep the glow materials but turn off the ink-outline screen effect
// (use this if the picture looks wrong: black, smeared, or covered in lines).
#define RIME_TOON_OUTLINES 1

#if WITH_EDITOR && RIME_GENERATED_MATERIALS

#include "Materials/Material.h"
#include "Materials/MaterialExpressionCustom.h"
#include "Materials/MaterialExpressionSceneTexture.h"
#include "Materials/MaterialExpressionVectorParameter.h"

UMaterialInterface* RimeMakeGlowMaterial(UObject* Outer)
{
	UMaterial* M = NewObject<UMaterial>(Outer, NAME_None, RF_Transient);
	M->SetShadingModel(MSM_Unlit);
	M->TwoSided = true;

	UMaterialExpressionVectorParameter* Param = NewObject<UMaterialExpressionVectorParameter>(M);
	Param->ParameterName = TEXT("Color");
	Param->DefaultValue = FLinearColor::White;
	M->GetExpressionCollection().AddExpression(Param);
	M->GetEditorOnlyData()->EmissiveColor.Connect(0, Param);

	M->PreEditChange(nullptr);
	M->PostEditChange();
	return M;
}

UMaterialInterface* RimeMakeToonPostMaterial(UObject* Outer)
{
#if !RIME_TOON_OUTLINES
	return nullptr;
#else
	UMaterial* M = NewObject<UMaterial>(Outer, NAME_None, RF_Transient);
	M->MaterialDomain = MD_PostProcess;

	UMaterialExpressionSceneTexture* SceneColor = NewObject<UMaterialExpressionSceneTexture>(M);
	SceneColor->SceneTextureId = PPI_PostProcessInput0;
	UMaterialExpressionSceneTexture* SceneDepth = NewObject<UMaterialExpressionSceneTexture>(M);
	SceneDepth->SceneTextureId = PPI_SceneDepth;

	UMaterialExpressionCustom* Ink = NewObject<UMaterialExpressionCustom>(M);
	Ink->OutputType = CMOT_Float3;
	Ink->Inputs.Reset();
	{
		FCustomInput In;
		In.InputName = TEXT("SceneCol");
		In.Input.Connect(0, SceneColor);
		Ink->Inputs.Add(In);
	}
	{
		FCustomInput In;
		In.InputName = TEXT("Dep");
		In.Input.Connect(0, SceneDepth);
		Ink->Inputs.Add(In);
	}
	{
		FCustomInput In;
		In.InputName = TEXT("Texel");
		In.Input.Connect(2, SceneDepth);   // InvSize output
		Ink->Inputs.Add(In);
	}
	// Outline where depth curves sharply; quantise brightness into bands for a cel look.
	Ink->Code = TEXT(
		"float2 UV = GetDefaultSceneTextureUV(Parameters, 1);\n"
		"float D0 = Dep.r;\n"
		"float2 O = Texel.xy * 1.6;\n"
		"float Sum = 0;\n"
		"Sum += SceneTextureLookup(UV + float2(O.x, 0), 1, false).r;\n"
		"Sum += SceneTextureLookup(UV - float2(O.x, 0), 1, false).r;\n"
		"Sum += SceneTextureLookup(UV + float2(0, O.y), 1, false).r;\n"
		"Sum += SceneTextureLookup(UV - float2(0, O.y), 1, false).r;\n"
		"float Edge = saturate((abs(Sum - 4.0 * D0) / max(D0, 1.0) - 0.012) * 60.0);\n"
		"Edge *= saturate(1.0 - D0 / 30000.0);\n"
		"float3 C = SceneCol.rgb;\n"
		"float L = max(dot(C, float3(0.3, 0.59, 0.11)), 0.0001);\n"
		"float Q = (floor(L * 6.0) + 0.5) / 6.0;\n"
		"C *= lerp(1.0, Q / L, 0.5);\n"
		"return lerp(C, float3(0.02, 0.02, 0.06), Edge);\n");

	M->GetExpressionCollection().AddExpression(SceneColor);
	M->GetExpressionCollection().AddExpression(SceneDepth);
	M->GetExpressionCollection().AddExpression(Ink);
	M->GetEditorOnlyData()->EmissiveColor.Connect(0, Ink);

	M->PreEditChange(nullptr);
	M->PostEditChange();
	return M;
#endif
}

#else

UMaterialInterface* RimeMakeGlowMaterial(UObject*) { return nullptr; }
UMaterialInterface* RimeMakeToonPostMaterial(UObject*) { return nullptr; }

#endif
