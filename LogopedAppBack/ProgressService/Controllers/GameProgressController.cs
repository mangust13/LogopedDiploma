using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProgressService.Contracts;
using ProgressService.Services;

namespace ProgressService.Controllers;

[ApiController]
[Route("game-progress")]
[Authorize]
public class GameProgressController : ControllerBase
{
    private readonly IGameProgressService _service;
    private readonly IUserAccessService _userAccessService;

    public GameProgressController(
        IGameProgressService service,
        IUserAccessService userAccessService)
    {
        _service = service;
        _userAccessService = userAccessService;
    }

    [HttpPost("complete")]
    public async Task<IActionResult> Complete(
        [FromBody] CompleteGameDto dto,
        CancellationToken cancellationToken)
    {
        if (!GameProgressService.IsSupportedGame(dto.GameType) || dto.ChildId <= 0 ||
            !GameProgressService.IsSupportedPosition(dto.PositionCode) ||
            string.IsNullOrWhiteSpace(dto.Sound) || dto.Sound.Length > 10)
            return BadRequest("Invalid game parameters");

        if (!User.IsInRole("User") || !await _userAccessService.OwnsChildAsync(dto.ChildId, cancellationToken))
            return Forbid();

        await _service.CompleteGameAsync(dto);
        return Ok();
    }

    [HttpGet("roadmap")]
    public async Task<IActionResult> GetRoadmap([FromQuery] int childId, [FromQuery] string sound)
    {
        if (string.IsNullOrWhiteSpace(sound))
            return BadRequest("sound is required");

        var result = await _service.GetRoadmapAsync(childId, sound);
        return Ok(result);
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary([FromQuery] int childId, [FromQuery] string sounds)
    {
        if (string.IsNullOrWhiteSpace(sounds))
            return BadRequest("sounds is required");

        var soundList = sounds.Split(',', StringSplitOptions.RemoveEmptyEntries);
        var result = await _service.GetSoundsSummaryAsync(childId, soundList);
        return Ok(result);
    }

    [HttpDelete("child/{childId:int}")]
    [Authorize(Roles = "User")]
    public async Task<IActionResult> ResetChildProgress(
        int childId,
        CancellationToken cancellationToken)
    {
        if (!await _userAccessService.OwnsChildAsync(childId, cancellationToken))
            return Forbid();

        await _service.ResetChildProgressAsync(childId, cancellationToken);
        return NoContent();
    }
}
