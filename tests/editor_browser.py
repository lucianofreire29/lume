"""Teste de ponta a ponta usando somente os exemplos fictícios do Lirio."""

import shutil
from os import environ

from playwright.sync_api import expect, sync_playwright

URL = environ.get("LIRIO_TEST_URL", "http://127.0.0.1:3000")


def check_editor(page):
    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def choose(name, label):
        page.get_by_role("combobox", name=name, exact=True).select_option(label=label)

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
