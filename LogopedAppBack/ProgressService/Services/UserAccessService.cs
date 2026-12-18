using System.Text.Json;

namespace ProgressService.Services;

public class UserAccessService(
    HttpClient httpClient,
    IHttpContextAccessor httpContextAccessor) : IUserAccessService
{
    public async Task<bool> OwnsChildAsync(
        int childId,
        CancellationToken cancellationToken = default)
    {
        var token = httpContextAccessor.HttpContext?
            .Request.Headers.Authorization.ToString();

        if (string.IsNullOrWhiteSpace(token))
            return false;

        using var request = new HttpRequestMessage(HttpMethod.Get, "/children");
        request.Headers.TryAddWithoutValidation("Authorization", token);

        HttpResponseMessage response;

        try
        {
            response = await httpClient.SendAsync(request, cancellationToken);
        }
        catch (HttpRequestException)
        {
            return false;
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return false;
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
                return false;

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            var children = await JsonSerializer.DeserializeAsync<List<ChildReferenceDto>>(
                stream,
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true },
                cancellationToken);

            return children?.Any(child => child.Id == childId) == true;
        }
    }

    private sealed class ChildReferenceDto
    {
        public int Id { get; set; }
    }
}
