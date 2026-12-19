# Stage 1: build a static binary (the page is embedded in it)
FROM golang:1.25-alpine AS builder
WORKDIR /src
COPY go.mod ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /gag .

# Stage 2: distroless, runs as uid 65532 on port 8080, writes only to /data
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=builder /gag /gag
ENV DATA_DIR=/data LISTEN_ADDR=:8080 TZ=Europe/Paris
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/gag"]
