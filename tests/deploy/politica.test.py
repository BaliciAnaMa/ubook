import copy
import importlib.util
import pathlib
import unittest

RĂDĂCINĂ = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("politica", RĂDĂCINĂ / "deploy/aws/verifica-eveniment.py")
politica = importlib.util.module_from_spec(spec)
spec.loader.exec_module(politica)

SHA = "a" * 40
REPOZITORIU = "BaliciAnaMa/ubook"
EVENIMENT = {
    "action": "completed",
    "repository": {"full_name": REPOZITORIU},
    "workflow_run": {
        "conclusion": "success", "event": "push", "head_branch": "main",
        "name": "Verificări UBook", "path": ".github/workflows/ci.yml",
        "head_repository": {"full_name": REPOZITORIU}, "head_sha": SHA,
    },
}


class PoliticaTest(unittest.TestCase):
    def test_acceptă_numai_ci_verde_pe_versiunea_curentă(self):
        self.assertEqual(politica.verifica(EVENIMENT, SHA), SHA)

    def test_respinge_ci_pentru_altă_sursă_sau_alt_rezultat(self):
        modificări = {
            "conclusion": "failure", "event": "pull_request", "head_branch": "dezvoltare",
            "path": ".github/workflows/alt.yml", "head_repository": {"full_name": "extern/ubook"},
            "head_sha": "a" * 39 + ";",
        }
        for cheie, valoare in modificări.items():
            with self.subTest(cheie=cheie), self.assertRaises(ValueError):
                eveniment = copy.deepcopy(EVENIMENT)
                eveniment["workflow_run"][cheie] = valoare
                politica.verifica(eveniment, SHA)

    def test_respinge_commitul_depasit(self):
        with self.assertRaises(ValueError):
            politica.verifica(EVENIMENT, "b" * 40)

    def test_respinge_evenimentul_incomplet(self):
        with self.assertRaises(ValueError):
            politica.verifica({"action": "completed"}, SHA)


if __name__ == "__main__":
    unittest.main()
