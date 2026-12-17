FROM rust:1-slim-bookworm AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY vendor ./vendor
COPY maps.json balance.json ./
COPY src ./src
RUN cargo build --locked --release

FROM debian:bookworm-slim
COPY --from=build /app/target/release/riptide-party /usr/local/bin/riptide-party
ENV BIND_HOST=0.0.0.0
USER 10001
EXPOSE 8790
CMD ["riptide-party"]
