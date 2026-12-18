using Microsoft.EntityFrameworkCore;
using ProgressService.Contracts;
using ProgressService.Domain;
using ProgressService.Infrastructure;

namespace ProgressService.Services;

public class GameProgressService(ProgressDbContext db, IActivityService activityService) : IGameProgressService
{
    private static readonly string[] GameTypes =
        ["SwipeGame", "MatchingGame", "ClassificationGame"];

    private static readonly Dictionary<int, string> PositionNames = new()
    {
        { 1, "Початок слова" },
        { 2, "Середина слова" },
        { 3, "Кінець слова" },
        { 4, "Збіг приголосних" },
    };

    private static readonly Dictionary<string, string> GameDisplayNames = new()
    {
        { "SwipeGame", "Гортай картинки" },
        { "MatchingGame", "Знайди однакові" },
        { "ClassificationGame", "Розклади по групах" },
    };

    private const int TotalPositions = 4;
    private static readonly int TotalSteps = TotalPositions * GameTypes.Length;

    public static bool IsSupportedGame(string gameType) => GameTypes.Contains(gameType);

    public static bool IsSupportedPosition(int positionCode) =>
        positionCode is >= 1 and <= TotalPositions;

    public async Task CompleteGameAsync(CompleteGameDto dto)
    {
        var normalizedSound = dto.Sound.ToLower();
        var existing = await db.GameProgresses.FirstOrDefaultAsync(p =>
            p.ChildId == dto.ChildId &&
            p.Sound == normalizedSound &&
            p.PositionCode == dto.PositionCode &&
            p.GameType == dto.GameType);

        if (existing is not null)
        {
            existing.IsCompleted = true;
            existing.CompletedAt = DateTime.UtcNow;
        }
        else
        {
            db.GameProgresses.Add(new GameProgress
            {
                ChildId = dto.ChildId,
                Sound = normalizedSound,
                PositionCode = dto.PositionCode,
                GameType = dto.GameType,
                IsCompleted = true,
                CompletedAt = DateTime.UtcNow,
            });
        }

        await db.SaveChangesAsync();
        await activityService.TrackAsync(dto.ChildId, "Game");
    }

    public async Task<SoundRoadmapDto> GetRoadmapAsync(int childId, string sound)
    {
        var completedSet = await GetCompletedGamesAsync(childId, sound);
        var positions = new List<PositionStatusDto>();

        for (var positionCode = 1; positionCode <= TotalPositions; positionCode++)
        {
            var games = GameTypes.Select(gameType => new GameStatusDto
            {
                GameType = gameType,
                DisplayName = GameDisplayNames[gameType],
                IsCompleted = completedSet.Contains((positionCode, gameType)),
            }).ToList();

            positions.Add(new PositionStatusDto
            {
                PositionCode = positionCode,
                DisplayName = PositionNames[positionCode],
                IsUnlocked = IsPositionUnlocked(completedSet, positionCode),
                Games = games,
            });
        }

        var completedSteps = CountCompletedSteps(completedSet);

        return new SoundRoadmapDto
        {
            Sound = sound,
            CompletedSteps = completedSteps,
            TotalSteps = TotalSteps,
            ProgressPercent = (int)Math.Round((double)completedSteps / TotalSteps * 100),
            Positions = positions,
        };
    }

    public async Task<List<SoundProgressSummaryDto>> GetSoundsSummaryAsync(int childId, IEnumerable<string> sounds)
    {
        var soundList = sounds.Select(sound => sound.ToLower()).ToList();
        var completedEntries = await db.GameProgresses
            .Where(p => p.ChildId == childId && p.IsCompleted && soundList.Contains(p.Sound))
            .Select(p => new { p.Sound, p.PositionCode, p.GameType })
            .ToListAsync();

        return soundList.Select(sound =>
        {
            var completedSet = completedEntries
                .Where(entry => entry.Sound == sound)
                .Select(entry => (entry.PositionCode, entry.GameType))
                .ToHashSet();
            var completedSteps = CountCompletedSteps(completedSet);

            return new SoundProgressSummaryDto
            {
                Sound = sound,
                ProgressPercent = (int)Math.Round((double)completedSteps / TotalSteps * 100),
            };
        }).ToList();
    }

    public async Task ResetChildProgressAsync(
        int childId,
        CancellationToken cancellationToken = default)
    {
        await db.GameProgresses
            .Where(progress => progress.ChildId == childId)
            .ExecuteDeleteAsync(cancellationToken);
    }

    private async Task<HashSet<(int PositionCode, string GameType)>> GetCompletedGamesAsync(
        int childId,
        string sound,
        CancellationToken cancellationToken = default)
    {
        var normalizedSound = sound.ToLower();
        var entries = await db.GameProgresses
            .Where(p => p.ChildId == childId && p.Sound == normalizedSound && p.IsCompleted)
            .Select(p => new { p.PositionCode, p.GameType })
            .ToListAsync(cancellationToken);

        return entries.Select(entry => (entry.PositionCode, entry.GameType)).ToHashSet();
    }

    private static bool IsPositionUnlocked(
        HashSet<(int PositionCode, string GameType)> completedSet,
        int positionCode)
    {
        return positionCode == 1 ||
            GameTypes.All(gameType => completedSet.Contains((positionCode - 1, gameType)));
    }

    private static int CountCompletedSteps(
        HashSet<(int PositionCode, string GameType)> completedSet)
    {
        return completedSet.Count(entry =>
            IsSupportedPosition(entry.PositionCode) && IsSupportedGame(entry.GameType));
    }
}
