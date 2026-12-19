using UnrealBuildTool;

public class RimeholdEditorTarget : TargetRules
{
	public RimeholdEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("Rimehold");
	}
}
