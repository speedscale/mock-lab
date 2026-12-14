FROM golang:1.26 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd ./cmd
RUN CGO_ENABLED=0 go build -buildvcs=false -o /orders-loop ./cmd/orders-loop

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /orders-loop /orders-loop
EXPOSE 8080
ENTRYPOINT ["/orders-loop"]
