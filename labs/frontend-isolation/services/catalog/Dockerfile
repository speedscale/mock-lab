FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod main.go products.json ./
RUN CGO_ENABLED=0 go build -o /catalog .

FROM gcr.io/distroless/static
COPY --from=build /catalog /catalog
EXPOSE 8081
ENTRYPOINT ["/catalog"]
