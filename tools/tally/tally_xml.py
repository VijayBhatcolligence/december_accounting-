"""TallyPrime XML: build import requests from a scenario, read ledger balances back.

TallyPrime answers XML over HTTP when it runs as a server (F1 Help > Settings > Advanced
Configuration, or Exchange > Data Synchronization: "TallyPrime acts as Server", port 9000)
with the target company loaded. Docs: https://help.tallysolutions.com/xml-integration/

Sign convention in Tally XML: a debit line carries ISDEEMEDPOSITIVE=Yes and a NEGATIVE
amount; a credit line ISDEEMEDPOSITIVE=No and a positive amount. Ledger closing balances
come back negative for debit balances. Everything leaving this module uses OUR convention:
debit positive, credit negative.

VERIFY ON THE FIRST RUN against your TallyPrime release; adjust here, nowhere else.
"""
from xml.sax.saxutils import escape
import xml.etree.ElementTree as ET


def _date(iso):  # 2026-11-05 -> 20261105
    return iso.replace("-", "")


def _ledger_master(l):
    return (f'<LEDGER NAME="{escape(l["name"])}" ACTION="Create">'
            f'<NAME.LIST><NAME>{escape(l["name"])}</NAME></NAME.LIST>'
            f'<PARENT>{escape(l["group"])}</PARENT></LEDGER>')


def _voucher(sc):
    parts = [f'<VOUCHER VCHTYPE="{escape(sc["voucher_type"])}" ACTION="Create">',
             f'<DATE>{_date(sc["date"])}</DATE>',
             f'<VOUCHERTYPENAME>{escape(sc["voucher_type"])}</VOUCHERTYPENAME>',
             f'<NARRATION>{escape(sc["narration"])}</NARRATION>']
    for l in sc["lines"]:
        dr = l["side"] == "Dr"
        amt = -l["amount"] if dr else l["amount"]
        parts.append('<ALLLEDGERENTRIES.LIST>'
                     f'<LEDGERNAME>{escape(l["ledger"])}</LEDGERNAME>'
                     f'<ISDEEMEDPOSITIVE>{"Yes" if dr else "No"}</ISDEEMEDPOSITIVE>'
                     f'<AMOUNT>{amt:.2f}</AMOUNT>'
                     '</ALLLEDGERENTRIES.LIST>')
    parts.append('</VOUCHER>')
    return "".join(parts)


def _envelope(report, company, messages):
    return ('<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA>'
            f'<REQUESTDESC><REPORTNAME>{report}</REPORTNAME><STATICVARIABLES>'
            f'<SVCURRENTCOMPANY>{escape(company)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC>'
            '<REQUESTDATA>'
            + "".join(f'<TALLYMESSAGE xmlns:UDF="TallyUDF">{m}</TALLYMESSAGE>' for m in messages)
            + '</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>')


def masters_request(scenario, company):
    """Create the scenario's ledgers (Tally skips ones that exist)."""
    return _envelope("All Masters", company, [_ledger_master(l) for l in scenario["ledgers"]])


def voucher_request(scenario, company):
    return _envelope("Vouchers", company, [_voucher(scenario)])


def balances_request(company):
    """Every ledger with its group and closing balance (= the trial balance at ledger level)."""
    return ('<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST>'
            '<TYPE>Collection</TYPE><ID>AikyatLedgerBalances</ID></HEADER><BODY><DESC>'
            '<STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>'
            f'<SVCURRENTCOMPANY>{escape(company)}</SVCURRENTCOMPANY></STATICVARIABLES>'
            '<TDL><TDLMESSAGE><COLLECTION NAME="AikyatLedgerBalances" ISMODIFY="No">'
            '<TYPE>Ledger</TYPE><FETCH>Name,Parent,ClosingBalance</FETCH>'
            '</COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>')


def parse_balances(xml_text):
    """-> {ledger: {"group": str, "balance": float debit-positive}}"""
    root = ET.fromstring(xml_text)
    out = {}
    for led in root.iter("LEDGER"):
        name = led.get("NAME") or (led.findtext("NAME") or "").strip()
        raw = (led.findtext("CLOSINGBALANCE") or "0").strip() or "0"
        try:
            val = float(raw.replace(",", ""))
        except ValueError:
            val = 0.0
        out[name] = {"group": (led.findtext("PARENT") or "").strip(), "balance": round(-val, 2)}
    return out


def import_result(xml_text):
    """-> {"created": n, "altered": n, "errors": n, "text": raw} from Tally's import answer."""
    root = ET.fromstring(xml_text)
    get = lambda tag: int((root.findtext(f".//{tag}") or "0").strip() or 0)
    return {"created": get("CREATED"), "altered": get("ALTERED"), "errors": get("ERRORS"),
            "text": xml_text[:2000]}
