using UnrealBuildTool;

public class RimeholdTarget : TargetRules
{
	public RimeholdTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("Rimehold");
	}
}
