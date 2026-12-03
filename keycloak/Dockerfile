# Keycloak do sistema de estoque para o Render (plano gratuito: sem disco, então o realm vai na imagem).
# Versão da imagem: confirmar a 26.x estável mais recente antes do deploy.
FROM quay.io/keycloak/keycloak:26.4
COPY realm-estoque-cin.json /opt/keycloak/data/import/realm.json
RUN /opt/keycloak/bin/kc.sh build
ENTRYPOINT ["/opt/keycloak/bin/kc.sh"]
# start: modo de produção. O realm só é importado na primeira subida.
CMD ["start", "--import-realm"]
