namespace ExerciseService.Domain;

public class SoundCard
{
    public int Id { get; set; }
    public string Sound { get; set; } = string.Empty;
    public string Word { get; set; } = string.Empty;
    public string ImageFile { get; set; } = string.Empty;
    public bool IsAlive { get; set; } = false;
    public int PositionId { get; set; }
    public SoundPosition Position { get; set; } = null!;
}

public class SoundPosition
{
    public int Id { get; set; }
    public int Code { get; set; }
    public string DisplayName { get; set; } = string.Empty;

    public List<SoundCard> SoundCards { get; set; } = new();
}
public static class SoundCardMedia
{
    public static string GetRelativePath(string sound, string imageFile) =>
        $"automation/sound-{MapSound(sound)}/{imageFile}";

    private static string MapSound(string sound) => sound switch
    {
        "р" => "r",
        "л" => "l",
        "с" => "s",
        "ш" => "sh",
        "ж" => "zh",
        "з" => "z",
        "ч" => "ch",
        "ц" => "ts",
        "дж" => "dzh",
        "дз" => "dz",
        _ => sound
    };
}
