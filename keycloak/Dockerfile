# Keycloak do sistema de estoque para o Render (plano gratuito: sem disco, então o realm vai na imagem).
# O build fixa as opções de build (banco e health) para o start usar a versão otimizada.
# Isso evita a reconfiguração na inicialização, que estourava os 512 MB do plano gratuito.
FROM quay.io/keycloak/keycloak:26.4
COPY realm-estoque-cin.json /opt/keycloak/data/import/realm.json
RUN /opt/keycloak/bin/kc.sh build --db=postgres --health-enabled=true
# cache local é opção de execução (não de build): sem o Infinispan distribuído, usa menos memória.
ENV KC_CACHE=local
ENTRYPOINT ["/opt/keycloak/bin/kc.sh"]
# start --optimized: sobe sem repetir a configuração. O realm só é importado na primeira subida.
CMD ["start", "--optimized", "--import-realm"]
