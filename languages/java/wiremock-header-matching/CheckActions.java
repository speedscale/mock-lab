import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

public class CheckActions {
    private static final URI BASE = URI.create("http://127.0.0.1:19974");
    private static final Duration TIMEOUT = Duration.ofSeconds(5);
    private static final HttpClient CLIENT = HttpClient.newBuilder()
            .connectTimeout(TIMEOUT)
            .version(HttpClient.Version.HTTP_1_1)
            .build();

    public static void main(String[] args) throws Exception {
        // Repeating each action catches a mock that cycles through responses.
        check(action("ListRoles"), 200, "roles");
        check(action("ListRoles"), 200, "roles");
        check(action("ListUsers"), 200, "users");
        check(action("ListUsers"), 200, "users");
        check(action("DeleteRole"), 404, null);
        check(action(null), 404, null);
        check(HttpRequest.newBuilder(BASE.resolve("/health")).GET(), 200, "ok");
    }

    private static HttpRequest.Builder action(String name) {
        HttpRequest.Builder request = HttpRequest.newBuilder(BASE.resolve("/iam"))
                .POST(HttpRequest.BodyPublishers.noBody());
        if (name != null) {
            request.header("x-acs-action", name);
        }
        return request;
    }

    private static void check(HttpRequest.Builder builder, int status, String body) throws Exception {
        HttpRequest request = builder.timeout(TIMEOUT).build();
        HttpResponse<String> response = CLIENT.send(request, HttpResponse.BodyHandlers.ofString());
        String action = request.headers().firstValue("x-acs-action").orElse("(no header)");
        String summary = request.method() + " " + request.uri().getPath() + " " + action
                + " -> " + response.statusCode();
        if (response.statusCode() != status || (body != null && !body.equals(response.body()))) {
            throw new AssertionError(summary + " " + response.body() + " expected " + status + (body == null ? "" : " " + body));
        }
        System.out.println(body == null ? summary : summary + " " + response.body());
    }
}
