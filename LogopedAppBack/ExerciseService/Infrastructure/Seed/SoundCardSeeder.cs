using System.Data;
using ExerciseService.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExerciseService.Infrastructure.Seed;

public static class SoundCardSeeder
{
    private static readonly List<SoundPosition> Positions = new()
    {
        new() { Code = 1, DisplayName = "Початок слова" },
        new() { Code = 2, DisplayName = "Середина слова" },
        new() { Code = 3, DisplayName = "Кінець слова" },
        new() { Code = 4, DisplayName = "Збіг приголосних" }
    };

    private static readonly List<(string Sound, string Word, string ImageFile, bool IsAlive)> Cards = new()
    {
        ("ч", "Човен", "1_boat.png", false),
        ("ч", "Чайка", "1_gull.png", true),
        ("ч", "Чуб", "1_hair.png", false),
        ("ч", "Чайник", "1_kettle.png", false),
        ("ч", "Чоботи", "1_leatherboots.png", false),
        ("ч", "Чоловік", "1_man.png", true),
        ("ч", "Чоботи гумові", "1_rubberboots.png", false),
        ("ч", "Чай", "1_tea.png", false),
        ("ч", "Черепаха", "1_turtle.png", true),
        ("ч", "Черв'як", "1_worm.png", true),

        ("л", "Лук", "1_bow.png", false),
        ("л", "Лампа", "1_lamp.png", false),
        ("л", "Листок", "1_leaf.png", false),
        ("л", "Лінза", "1_lens.png", false),
        ("л", "Лама", "1_llama.png", true),
        ("л", "Лист", "1_mail.png", false),
        ("л", "Лапа", "1_paw.png", false),
        ("л", "Лак", "1_polish.png", false),
        ("л", "Лопата", "1_shovel.png", false),
        ("л", "Ложка", "1_spoon.png", false),

        ("р", "Ромашка", "1_chamomile.png", false),
        ("р", "Рак", "1_crayfish.png", true),
        ("р", "Рана", "1_cut.png", false),
        ("р", "Роса", "1_dew.png", false),
        ("р", "Риба", "1_fish.png", true),
        ("р", "Рукавиці", "1_gloves.png", false),
        ("р", "Роги", "1_horns.png", false),
        ("р", "Рот", "1_mouth.png", false),
        ("р", "Ракетка", "1_racket.png", false),
        ("р", "Робот", "1_robot.png", false),

        ("с", "Сумка", "1_bag.png", false),
        ("с", "Собака", "1_dog.png", true),
        ("с", "Сукня", "1_dress.png", false),
        ("с", "Сом", "1_cop.png", true),
        ("с", "Сопілка", "1_flute.png", false),
        ("с", "Серце", "1_heart.png", false),
        ("с", "Сова", "1_owl.png", true),
        ("с", "Салат", "1_salad.png", false),
        ("с", "Сани", "1_sled.png", false),
        ("с", "Село", "1_village.png", false),

        ("ш", "Шоколад", "1_chocolate.png", false),
        ("ш", "Шафа", "1_closet.png", false),
        ("ш", "Шуба", "1_coat.png", false),
        ("ш", "Шериф", "1_cop.png", true),
        ("ш", "Шапка", "1_hat.png", false),
        ("ш", "Шолом", "1_helmet.png", false),
        ("ш", "Шия", "1_neck.png", false),
        ("ш", "Шампунь", "1_shampoo.png", false),
        ("ш", "Шорти", "1_shorts.png", false),
        ("ш", "Шина", "1_tire.png", false),

        ("ц", "Цегла", "1_brick.png", false),
        ("ц", "Цебро", "1_bucket.png", false),
        ("ц", "Цукерка", "1_candy.png", false),
        ("ц", "Цемент", "1_cement.png", false),
        ("ц", "Цикада", "1_cicada.png", true),
        ("ц", "Цифри", "1_digits.png", false),
        ("ц", "Цап", "1_goat.png", true),
        ("ц", "Цибуля", "1_onion.png", false),
        ("ц", "Царівна", "1_princess.png", true),
        ("ц", "Цукор", "1_sugar.png", false),

        ("з", "Зубр", "1_bison.png", true),
        ("з", "Заєць", "1_bunny.png", true),
        ("з", "Замок", "1_castle.png", false),
        ("з", "Земля", "1_earth.png", false),
        ("з", "Золото", "1_gold.png", false),
        ("з", "Замок", "1_lock.png", false),
        ("з", "Заметіль", "1_snow.png", false),
        ("з", "Захід сонця", "1_sunset.png", false),
        ("з", "Зуб", "1_tooth.png", false),
        ("з", "Зебра", "1_zebra.png", true),

        ("ж", "Жолудь", "1_acorn.png", false),
        ("ж", "Жалюзі", "1_blinds.png", false),
        ("ж", "Жаба", "1_frog.png", true),
        ("ж", "Жирафа", "1_giraffe.png", true),
        ("ж", "Жуйка", "1_gum.png", false),
        ("ж", "Желе", "1_jelly.png", false),
        ("ж", "Журнал", "1_magazine.png", false),
        ("ж", "Жало", "1_sting.png", false),
        ("ж", "Жилет", "1_vest.png", false),
        ("ж", "Жовток", "1_yolk.png", false)
    };

    public static async Task SeedAsync(ExerciseDbContext db, string mediaRoot)
    {
        foreach (var card in Cards)
        {
            var relativePath = SoundCardMedia.GetRelativePath(card.Sound, card.ImageFile);
            var fullPath = Path.Combine(mediaRoot, "static", relativePath);
            if (!File.Exists(fullPath))
                throw new FileNotFoundException("Sound card image is missing.", fullPath);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var positions = await db.SoundPositions.ToDictionaryAsync(position => position.Code);
        foreach (var position in Positions)
        {
            if (!positions.ContainsKey(position.Code))
                db.SoundPositions.Add(new SoundPosition { Code = position.Code, DisplayName = position.DisplayName });
        }
        await db.SaveChangesAsync();

        var positionMap = await db.SoundPositions.ToDictionaryAsync(position => position.Code, position => position.Id);
        var existing = await db.SoundCards.OrderBy(card => card.Id).ToListAsync();
        var retained = new HashSet<int>();

        foreach (var card in Cards)
        {
            var positionId = positionMap[ParsePositionFromFilename(card.ImageFile)];
            var match = existing.FirstOrDefault(item => !retained.Contains(item.Id) &&
                item.PositionId == positionId &&
                string.Equals(item.Sound, card.Sound, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(item.Word, card.Word, StringComparison.OrdinalIgnoreCase));

            if (match is null)
            {
                db.SoundCards.Add(new SoundCard
                {
                    Sound = card.Sound, Word = card.Word, ImageFile = card.ImageFile,
                    IsAlive = card.IsAlive, PositionId = positionId
                });
                continue;
            }

            retained.Add(match.Id);
            match.Sound = card.Sound;
            match.Word = card.Word;
            match.ImageFile = card.ImageFile;
            match.IsAlive = card.IsAlive;
        }

        db.SoundCards.RemoveRange(existing.Where(item => !retained.Contains(item.Id)));
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    private static int ParsePositionFromFilename(string filename)
    {
        var withoutExt = Path.GetFileNameWithoutExtension(filename);
        var firstUnderscore = withoutExt.IndexOf('_');

        if (firstUnderscore > 0 &&
            int.TryParse(withoutExt[..firstUnderscore], out var pos))
        {
            return pos;
        }

        return 1;
    }
}
