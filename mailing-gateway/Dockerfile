FROM php:8.3-fpm-bookworm
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/* \
    && php --ri pdo_sqlite > /dev/null
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-plugins --no-scripts --prefer-dist
COPY public public
COPY src src
COPY schema.sql .
RUN install -d -o www-data -g www-data /srv/data
