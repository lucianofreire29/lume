"""Teste de ponta a ponta usando somente os exemplos fictícios do Lirio."""

import shutil
from os import environ
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

URL = environ.get("LIRIO_TEST_URL", "http://127.0.0.1:3000")


def check_editor(page):
    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def choose(name, label):
        page.get_by_role("combobox", name=name, exact=True).select_option(label=label)

    fixture = page.request.get(URL + "/api/auth/config").json()
    if not fixture["emulator"] or fixture["firebase"]["projectId"] != "demo-lirio":
        raise RuntimeError(
            "Use o emulador de autenticação local com o projeto demo-lirio."
        )
    persistent = fixture["persistent"]
    email = f"editor-{uuid4().hex}@example.test"
    password = uuid4().hex
    dialog = page.locator("dialog")

    def credentials(address):
        dialog.get_by_label("E-mail", exact=True).fill(address)
        dialog.get_by_label("Senha", exact=True).fill(password)

    def logout():
        button("Minha conta").click()
        button("Sair da conta").click()
        expect(button("Entrar")).to_be_visible()

    tiles = page.locator(".tile")
    first = tiles.first
    amount = first.locator(".kpiNumber strong")
    page.goto(URL + "/?editor=exemplo")
    expect(tiles).to_have_count(6)
    expect(amount).to_contain_text("180.000,00")
    grip = first.locator(".dragWidget")
    grip.hover()
    page.mouse.down()
    target = tiles.nth(1).bounding_box()
    x = target["x"] + target["width"] / 2
    y = target["y"] + target["height"] / 2
    page.mouse.move(x, y, steps=6)
    expect(page.locator(".movingTile")).to_have_count(1)
    page.wait_for_function(
        """([x,y]) => {
          const r = document.querySelector('.movingTile .dragWidget').getBoundingClientRect()
          return Math.abs(r.left+r.width/2-x)<2 && Math.abs(r.top+r.height/2-y)<2
        }""",
        arg=[x, y],
    )
    page.keyboard.press("Escape")
    page.mouse.up()
    expect(page.locator(".movingTile")).to_have_count(0)
    expect(button("Desfazer")).to_be_disabled()
    expect(amount).to_contain_text("180.000,00")
    page.wait_for_function(
        """() => [...document.querySelectorAll('.tile')].every(el=>!el.getAnimations().length)"""
    )
    grip.drag_to(tiles.nth(1))
    expect(first.locator(".tileTitle")).to_have_text("Despesas")
    button("Desfazer").click()
    expect(amount).to_contain_text("180.000,00")
    button("Salvar cópia").click()
    expect(dialog).to_contain_text("Entre para salvar")
    page.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    expect(tiles).to_have_count(6)
    button("Salvar cópia").click()
    button("Criar conta").click()
    credentials(email)
    button("Criar minha conta").click()
    expect(dialog).to_have_count(0, timeout=12000)
    expect(page.locator(".sessionNotice")).to_contain_text("verificar a conta")
    button("Filtros").click()
    choose("Valor de Data", "Jun 2025")
    expect(amount).to_contain_text("42.000,00")
    button("Dashboards").click()
    expect(page.locator("dialog .row")).to_have_count(2)
    page.locator("dialog .row").last.click()
    expect(page.locator(".metrics")).to_be_visible()

    button("Importar planilha").click()
    page.locator("dialog select").select_option(label="Estoque")
    button("Usar exemplo").click()
    button("Criar do zero").click()
    expect(tiles).to_have_count(0)
    page.get_by_label("Nome do dashboard").fill("Saldo de estoque")
    button("Adicionar indicador").click()
    expect(amount).to_have_text("372")
    for kind in ("Barras", "Linhas", "Pizza", "Tabela"):
        button(kind).click()
    choose("Agrupar por", "Produto")
    expect(page.locator(".tile tbody tr")).to_have_count(6)
    choose("Filtro deste componente", "Categoria")
    choose("Valor de Categoria", "Papelaria")
    expect(page.locator(".tile tbody tr")).to_have_count(3)
    expect(amount).to_have_text("372")
    button("Visualizar").click()
    expect(page.locator(".previewBoard .tile")).to_have_count(5)
    button("Editar").click()
    button("Salvar painel").click()
    expect(page.locator("h1")).to_have_text("Saldo de estoque")
    button("Filtros").click()
    choose("Valor de Categoria", "Acessórios")
    expect(amount).to_have_text("72")
    expect(tiles.last).to_contain_text("Sem dados")
    button("Limpar filtros").click()
    button("Editar dashboard").click()
    expect(tiles).to_have_count(5)
    page.set_viewport_size({"width": 390, "height": 844})
    button("Salvar painel").click()
    expect(page.locator("h1")).to_have_text("Saldo de estoque")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.set_viewport_size({"width": 1366, "height": 900})
    page.goto(URL + "/")
    expect(button("Minha conta")).to_be_enabled()
    button("Dashboards").click()
    expect(page.locator("dialog .row")).to_have_count(3)
    dialog.get_by_text("Saldo de estoque").click()
    expect(tiles).to_have_count(5)
    expect(amount).to_have_text("372")
    if persistent:
        button("Projetos").click()
        dialog.get_by_label("Nome do projeto").fill("Projeto vazio")
        button("Criar projeto").click()
        expect(page.locator("h1")).to_have_text("Projeto vazio")
        button("Aparência").click()
        button("Azul corporativo").click()
        expect(button("Azul corporativo")).to_have_attribute("aria-pressed", "true")
        button("Escuro").click()
        expect(button("Escuro")).to_be_enabled()
        button("Fechar").click()
        expect(page.locator(".shell.blue.dark")).to_have_count(1)
    logout()
    expect(page.locator("h1")).to_have_text("Visão financeira")
    button("Entrar").click()
    button("Criar conta").click()
    credentials("second-" + email)
    button("Criar minha conta").click()
    expect(button("Minha conta")).to_be_enabled()
    if persistent:
        expect(page.locator(".shell.blue")).to_have_count(0)
        button("Projetos").click()
        expect(dialog.get_by_text("Projeto vazio")).to_have_count(0)
        button("Fechar").click()
    button("Dashboards").click()
    expect(page.locator("dialog .row")).to_have_count(1)
    button("Fechar").click()
    logout()
    button("Entrar").click()
    button("Esqueci minha senha").click()
    dialog.get_by_label("E-mail", exact=True).fill(email)
    button("Enviar link").click()
    expect(dialog.get_by_role("status")).to_contain_text("redefinir sua senha")
    credentials(email)
    dialog.get_by_role("button", name="Entrar", exact=True).click()
    expect(button("Minha conta")).to_be_enabled()
    button("Dashboards").click()
    expect(page.locator("dialog .row")).to_have_count(3)
    if persistent:
        expect(page.locator(".shell.blue.dark")).to_have_count(1)
        button("Fechar").click()
        button("Projetos").click()
        expect(dialog.get_by_text("Projeto vazio")).to_be_visible()
        dialog.locator(".row", has_text="Projeto vazio").click()
        expect(
            page.get_by_role("heading", name="Crie seu primeiro dashboard")
        ).to_be_visible()


if __name__ == "__main__":
    with sync_playwright() as p:
        chrome = shutil.which("google-chrome") or shutil.which("chromium")
        browser = p.chromium.launch(executable_path=chrome)
        page = browser.new_page(viewport={"width": 1366, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(10000)
        check_editor(page)
        assert not errors, errors
        browser.close()
        print("Editor manual validado no navegador.")
