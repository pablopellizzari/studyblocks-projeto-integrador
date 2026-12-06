# Studyblocks | Projeto Integrador

Painel de estudos para Windows, de Pablo Pellizzari Bisollo. A edição acadêmica reúne matérias, sessões de foco, intervalos, anotações, histórico e estatísticas. Ela usa JavaScript, React, Electron e SQLite.

## Executar a aplicação

Requisitos: Windows x64, Node.js 24 e npm. Maven 3.9 e um JDK 17 ou mais recente são necessários para executar o build pelo Maven. A primeira instalação de dependências precisa de acesso aos repositórios npm e Maven. O painel e o Swagger funcionam localmente após a instalação.

Na raiz do projeto, execute:

```powershell
mvn verify
npm start
```

O `mvn verify` instala as dependências do Node por meio de `npm ci`, resolve o WebJar do Swagger UI, confere os arquivos distribuídos, executa os testes e compila a interface em `dist/`. O Maven usa o `package-lock.json` para a instalação JavaScript e fixa a versão do Swagger UI em `pom.xml`. Se você quiser apenas iniciar o painel, `npm ci` e `npm start` também são suficientes.

Os dados do desktop ficam em `Studyblocks Integrador Entrega`, na pasta de dados do usuário do Windows. **Personalizar → Abrir pasta dos dados** mostra o local exato de `studyblocks.sqlite`.

## Demonstrar o CRUD e testar no Swagger

1. Em **Matérias**, selecione **Nova matéria** e cadastre `Matemática`.
2. Localize o cartão da matéria, selecione **Editar** e altere a meta.
3. Para demonstrar a exclusão, crie uma matéria de teste sem registros vinculados e use a lixeira. Matérias com histórico, anotações, planos ou uma sessão ativa podem ser arquivadas para preservar os vínculos.
4. Em **Personalizar → API de matérias → Abrir Swagger**, consulte e experimente os mesmos comandos. A API acessa o mesmo SQLite da janela, e as alterações aparecem na lista de matérias do painel.

| Operação | Método e caminho | Resposta de sucesso |
| --- | --- | --- |
| Criar | `POST /api/materias` | `201 Created` |
| Listar | `GET /api/materias` | `200 OK` |
| Consultar | `GET /api/materias/{id}` | `200 OK` |
| Editar | `PUT /api/materias/{id}` | `200 OK` |
| Excluir | `DELETE /api/materias/{id}` | `204 No Content` |

Exemplo de entrada para criar ou editar:

```json
{ "name": "Matemática", "color": "#b49af4", "goal": 10 }
```

`goal` é a meta total em horas. Em uma edição, use o `id` retornado no cadastro. A API responde `400` a entradas inválidas, `404` a matérias ausentes e `409` a nomes duplicados ou tentativas de excluir matérias com vínculos. A especificação está em [api/openapi.json](api/openapi.json).

Para avaliar a API independentemente da interface desktop, execute `npm run api` e abra [http://127.0.0.1:3210/docs/](http://127.0.0.1:3210/docs/). Esse comando usa um banco de demonstração separado. A API do desktop abre sob demanda e aceita conexões locais na porta mostrada pelo navegador.

## Organização do código e testes

- `src/`: páginas, componentes React e interface dos três modos do aplicativo.
- `shared/`: regras de matérias, sessões, planejamento, caderno e progresso.
- `electron/`: ciclo de vida da janela, ponte IPC e repositório SQLite.
- `api/`: adaptação HTTP, especificação OpenAPI e arquivos locais do Swagger UI.
- `tests/`: testes de regras de negócio, persistência e integração do CRUD HTTP.

O `StudyEngine` concentra as regras aplicadas pela janela e pela API. O repositório SQLite grava o estado em uma operação parametrizada. Se uma gravação falha durante um comando, o motor restaura o estado em memória. O arquivo OpenAPI descreve somente a API de matérias.

| Comando | O que verifica |
| --- | --- |
| `npm test` | Regras de estudo, migração, persistência, CRUD HTTP e recursos locais do Swagger |
| `npm run build` | Compilação de produção da interface |
| `npm run test:desktop` | CRUD na janela do Electron, com um perfil de teste isolado e após o build |

## Relação com o modelo de negócio original

O [PDF original de Modelo de Negócio e Arquitetura](docs/Modelo-de-Negocio-e-Arquitetura.pdf) foi preservado. A edição final mantém o público e a proposta do MVP: estudantes podem organizar o tempo por matéria, iniciar e pausar sessões, registrar intervalos opcionais, editar anotações e consultar o histórico em um computador Windows, sem cadastro.

| Previsão original | Implementação entregue |
| --- | --- |
| Interface em JavaFX e aplicação Java | Interface React no Electron e regras de negócio em JavaScript |
| SQLite com entidades relacionais ilustradas no diagrama | SQLite armazena o estado principal como JSON. A aplicação valida vínculos entre matérias, sessões e intervalos. |
| Uso local e sem servidor para as funções iniciais | O painel funciona com o SQLite local. A API HTTP é opcional e serve à avaliação pelo Swagger. |
| Sessão com duração padrão e intervalo opcional | Os padrões continuam em 50 minutos de estudo e 10 de descanso. As pausas ficam fora da duração efetiva. O aviso da meta mantém a contagem até o encerramento manual. |

Os widgets, o planejamento e a coleção de pets foram acrescentados depois do MVP. O PDF registra o planejamento original e esta seção descreve a arquitetura executada na entrega.
