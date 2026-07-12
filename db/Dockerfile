# Base de datos MySQL del hostal.
# El schema se monta desde ./init vía docker-compose (volumen),
# no se copia en la imagen, para poder actualizar el SQL sin rebuild.
FROM mysql:8.4

ENV MYSQL_DATABASE=hostal_boutique

EXPOSE 3306
