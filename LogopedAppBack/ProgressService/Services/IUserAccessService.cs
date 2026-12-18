namespace ProgressService.Services;

public interface IUserAccessService
{
    Task<bool> OwnsChildAsync(
        int childId,
        CancellationToken cancellationToken = default);
}
