# Event 001 · every tag of Tally's posted voucher

Generated from Tally's own export `../exports/tally_daybook_2-Dec-26.xml` (Day Book, detailed, with bill-wise and inventory
details; the file is UTF-16, as Tally writes it). Every tag that had a value is listed, in Tally's order. Empty tags are
left out. "yes" = the tag is named in fields.md with its meaning and where it goes. Otherwise the last column says what
it is (section letter of fields.md), or that it is a status flag at Tally's default for this invoice.

Voucher attributes: {'REMOTEID': '3cf4836c-5556-40c7-92f0-704e16427c9a-00000001', 'VCHKEY': '3cf4836c-5556-40c7-92f0-704e16427c9a-0000b515:00000008', 'VCHTYPE': 'Sales', 'ACTION': 'Create', 'OBJVIEW': 'Invoice Voucher View'}

| # | XML path | Value | Meaning (section of fields.md, or why it does not matter here) |
|---|---|---|---|
| 1 | `ADDRESS.LIST/ADDRESS` | 12, 3rd Main, Rajajinagar Industrial Estate | yes |
| 2 | `ADDRESS.LIST/ADDRESS` | Bengaluru | yes |
| 3 | `BASICBUYERADDRESS.LIST/BASICBUYERADDRESS` | 12, 3rd Main, Rajajinagar Industrial Estate | yes |
| 4 | `BASICBUYERADDRESS.LIST/BASICBUYERADDRESS` | Bengaluru | yes |
| 5 | `OLDAUDITENTRYIDS.LIST/OLDAUDITENTRYIDS` | -1 | audit trail id, none yet |
| 6 | `DATE` | 20261202 | yes |
| 7 | `VCHSTATUSDATE` | 20261202 | status date (= date) |
| 8 | `GUID` | 3cf4836c-5556-40c7-92f0-704e16427c9a-00000001 | yes |
| 9 | `GSTREGISTRATIONTYPE` | Regular | yes |
| 10 | `VATDEALERTYPE` | Regular | old VAT field, mirrors the registration type |
| 11 | `STATENAME` | Karnataka | yes |
| 12 | `COUNTRYOFRESIDENCE` | India | yes |
| 13 | `PARTYGSTIN` | 29AAPFG7315M1ZQ | yes |
| 14 | `PLACEOFSUPPLY` | Karnataka | yes |
| 15 | `VOUCHERTYPENAME` | Sales | A · voucher type |
| 16 | `PARTYNAME` | Ganesh Engineering | yes |
| 17 | `GSTREGISTRATION` | Karnataka Registration {TAXTYPE: GST, TAXREGISTRATION: 29AAECU0000U1Z1} | yes |
| 18 | `CMPGSTIN` | 29AAECU0000U1Z1 | yes |
| 19 | `PARTYLEDGERNAME` | Ganesh Engineering | yes |
| 20 | `VOUCHERNUMBER` | SI/26-27/0420 | yes |
| 21 | `BASICBUYERNAME` | Ganesh Engineering | yes |
| 22 | `CMPGSTREGISTRATIONTYPE` | Regular | yes |
| 23 | `PARTYMAILINGNAME` | Ganesh Engineering | yes |
| 24 | `PARTYPINCODE` | 560044 | yes |
| 25 | `CONSIGNEEGSTIN` | 29AAPFG7315M1ZQ | C · consignee = buyer (our app consignee_gstin, 0010) |
| 26 | `CONSIGNEEMAILINGNAME` | Ganesh Engineering | C · consignee (consignee_name) |
| 27 | `CONSIGNEEPINCODE` | 560044 | C · consignee (consignee_pincode) |
| 28 | `CONSIGNEESTATENAME` | Karnataka | C · consignee (consignee_state_gst_code) |
| 29 | `CMPGSTSTATE` | Karnataka | yes |
| 30 | `CONSIGNEECOUNTRYNAME` | India | C · consignee (consignee_country_code) |
| 31 | `BASICBASEPARTYNAME` | Ganesh Engineering | C · buyer name again |
| 32 | `NUMBERINGSTYLE` | Auto Retain | yes |
| 33 | `CSTFORMISSUETYPE` | Not Applicable | old CST field, not applicable |
| 34 | `CSTFORMRECVTYPE` | Not Applicable | old CST field, not applicable |
| 35 | `FBTPAYMENTTYPE` | Default | old FBT field, default |
| 36 | `PERSISTEDVIEW` | Invoice Voucher View | yes |
| 37 | `VCHSTATUSTAXADJUSTMENT` | Default | status, default |
| 38 | `VCHSTATUSVOUCHERTYPE` | Sales | A · voucher type (status copy) |
| 39 | `VCHSTATUSTAXUNIT` | Karnataka Registration | G · our GST registration ("tax unit") |
| 40 | `VCHGSTCLASS` | Not Applicable | GST class, not applicable |
| 41 | `BUYERPINNUMBER` | AAPFG7315M | yes |
| 42 | `CONSIGNEEPINNUMBER` | AAPFG7315M | C · consignee PAN (consignee_pan) |
| 43 | `VCHENTRYMODE` | Item Invoice | yes |
| 44 | `DIFFACTUALQTY` | No | status flag at its default |
| 45 | `ISMSTFROMSYNC` | No | status flag at its default |
| 46 | `ISDELETED` | No | yes |
| 47 | `ISSECURITYONWHENENTERED` | No | yes |
| 48 | `ASORIGINAL` | No | status flag at its default |
| 49 | `AUDITED` | No | status flag at its default |
| 50 | `ISCOMMONPARTY` | No | status flag at its default |
| 51 | `FORJOBCOSTING` | No | status flag at its default |
| 52 | `ISOPTIONAL` | No | yes |
| 53 | `EFFECTIVEDATE` | 20261202 | yes |
| 54 | `USEFOREXCISE` | No | status flag at its default |
| 55 | `ISFORJOBWORKIN` | No | status flag at its default |
| 56 | `ALLOWCONSUMPTION` | No | status flag at its default |
| 57 | `USEFORINTEREST` | No | status flag at its default |
| 58 | `USEFORGAINLOSS` | No | status flag at its default |
| 59 | `USEFORGODOWNTRANSFER` | No | status flag at its default |
| 60 | `USEFORCOMPOUND` | No | status flag at its default |
| 61 | `USEFORSERVICETAX` | No | status flag at its default |
| 62 | `ISREVERSECHARGEAPPLICABLE` | No | yes |
| 63 | `ISSYSTEM` | No | status flag at its default |
| 64 | `ISFETCHEDONLY` | No | status flag at its default |
| 65 | `ISGSTOVERRIDDEN` | No | status flag at its default |
| 66 | `ISCANCELLED` | No | yes |
| 67 | `ISONHOLD` | No | yes |
| 68 | `ISSUMMARY` | No | status flag at its default |
| 69 | `ISECOMMERCESUPPLY` | No | yes |
| 70 | `ISBOENOTAPPLICABLE` | No | status flag at its default |
| 71 | `ISGSTSECSEVENAPPLICABLE` | No | status flag at its default |
| 72 | `IGNOREEINVVALIDATION` | No | status flag at its default |
| 73 | `CMPGSTISOTHTERRITORYASSESSEE` | No | status flag at its default |
| 74 | `PARTYGSTISOTHTERRITORYASSESSEE` | No | status flag at its default |
| 75 | `IRNJSONEXPORTED` | No | status flag at its default |
| 76 | `IRNCANCELLED` | No | status flag at its default |
| 77 | `IGNOREGSTCONFLICTINMIG` | No | status flag at its default |
| 78 | `ISOPBALTRANSACTION` | No | status flag at its default |
| 79 | `IGNOREGSTFORMATVALIDATION` | No | status flag at its default |
| 80 | `ISELIGIBLEFORITC` | Yes | yes |
| 81 | `IGNOREGSTOPTIONALUNCERTAIN` | No | status flag at its default |
| 82 | `UPDATESUMMARYVALUES` | No | status flag at its default |
| 83 | `ISEWAYBILLAPPLICABLE` | No | **not explained**: the company has e-Way Bill applicable, intrastate Yes (setup_03); see ../fields.md G |
| 84 | `ISDELETEDRETAINED` | No | status flag at its default |
| 85 | `ISNULL` | No | status flag at its default |
| 86 | `ISEXCISEVOUCHER` | No | status flag at its default |
| 87 | `EXCISETAXOVERRIDE` | No | status flag at its default |
| 88 | `USEFORTAXUNITTRANSFER` | No | status flag at its default |
| 89 | `ISEXER1NOPOVERWRITE` | No | status flag at its default |
| 90 | `ISEXF2NOPOVERWRITE` | No | status flag at its default |
| 91 | `ISEXER3NOPOVERWRITE` | No | status flag at its default |
| 92 | `IGNOREPOSVALIDATION` | No | status flag at its default |
| 93 | `EXCISEOPENING` | No | status flag at its default |
| 94 | `USEFORFINALPRODUCTION` | No | status flag at its default |
| 95 | `ISTDSOVERRIDDEN` | No | status flag at its default |
| 96 | `ISTCSOVERRIDDEN` | No | status flag at its default |
| 97 | `ISTDSTCSCASHVCH` | No | status flag at its default |
| 98 | `INCLUDEADVPYMTVCH` | No | status flag at its default |
| 99 | `ISSUBWORKSCONTRACT` | No | status flag at its default |
| 100 | `ISVATOVERRIDDEN` | No | status flag at its default |
| 101 | `IGNOREORIGVCHDATE` | No | status flag at its default |
| 102 | `ISVATPAIDATCUSTOMS` | No | status flag at its default |
| 103 | `ISDECLAREDTOCUSTOMS` | No | status flag at its default |
| 104 | `VATADVANCEPAYMENT` | No | status flag at its default |
| 105 | `VATADVPAY` | No | status flag at its default |
| 106 | `ISCSTDELCAREDGOODSSALES` | No | status flag at its default |
| 107 | `ISVATRESTAXINV` | No | status flag at its default |
| 108 | `ISSERVICETAXOVERRIDDEN` | No | status flag at its default |
| 109 | `ISISDVOUCHER` | No | status flag at its default |
| 110 | `ISEXCISEOVERRIDDEN` | No | status flag at its default |
| 111 | `ISEXCISESUPPLYVCH` | No | status flag at its default |
| 112 | `GSTNOTEXPORTED` | No | status flag at its default |
| 113 | `IGNOREGSTINVALIDATION` | No | status flag at its default |
| 114 | `ISGSTREFUND` | No | status flag at its default |
| 115 | `OVRDNEWAYBILLAPPLICABILITY` | No | status flag at its default |
| 116 | `ISVATPRINCIPALACCOUNT` | No | status flag at its default |
| 117 | `VCHSTATUSISVCHNUMUSED` | No | status flag at its default |
| 118 | `VCHGSTSTATUSISINCLUDED` | Yes | status flag at its default |
| 119 | `VCHGSTSTATUSISUNCERTAIN` | No | status flag at its default |
| 120 | `VCHGSTSTATUSISEXCLUDED` | No | status flag at its default |
| 121 | `VCHGSTSTATUSISAPPLICABLE` | Yes | status flag at its default |
| 122 | `VCHGSTSTATUSISGSTR2BRECONCILED` | No | status flag at its default |
| 123 | `VCHGSTSTATUSISGSTR2BONLYINPORTAL` | No | status flag at its default |
| 124 | `VCHGSTSTATUSISGSTR2BONLYINBOOKS` | No | status flag at its default |
| 125 | `VCHGSTSTATUSISGSTR2BMISMATCH` | No | status flag at its default |
| 126 | `VCHGSTSTATUSISGSTR2BINDIFFPERIOD` | No | status flag at its default |
| 127 | `VCHGSTSTATUSISRETEFFDATEOVERRDN` | No | status flag at its default |
| 128 | `VCHGSTSTATUSISOVERRDN` | No | status flag at its default |
| 129 | `VCHGSTSTATUSISSTATINDIFFDATE` | No | status flag at its default |
| 130 | `VCHGSTSTATUSISRETINDIFFDATE` | No | status flag at its default |
| 131 | `VCHGSTSTATUSMAINSECTIONEXCLUDED` | No | status flag at its default |
| 132 | `VCHGSTSTATUSISBRANCHTRANSFEROUT` | No | status flag at its default |
| 133 | `VCHGSTSTATUSISSYSTEMSUMMARY` | No | status flag at its default |
| 134 | `VCHSTATUSISUNREGISTEREDRCM` | No | status flag at its default |
| 135 | `VCHSTATUSISOPTIONAL` | No | status flag at its default |
| 136 | `VCHSTATUSISCANCELLED` | No | status flag at its default |
| 137 | `VCHSTATUSISDELETED` | No | status flag at its default |
| 138 | `VCHSTATUSISOPENINGBALANCE` | No | status flag at its default |
| 139 | `VCHSTATUSISFETCHEDONLY` | No | status flag at its default |
| 140 | `VCHGSTSTATUSISOPTIONALUNCERTAIN` | No | status flag at its default |
| 141 | `VCHSTATUSISREACCEPTFORHSNDONE` | No | status flag at its default |
| 142 | `VCHSTATUSISREACCEPHSNSIXONEDONE` | Yes | status flag at its default |
| 143 | `PAYMENTLINKHASMULTIREF` | No | status flag at its default |
| 144 | `ISSHIPPINGWITHINSTATE` | No | status flag at its default |
| 145 | `ISOVERSEASTOURISTTRANS` | No | status flag at its default |
| 146 | `ISDESIGNATEDZONEPARTY` | No | status flag at its default |
| 147 | `HASCASHFLOW` | No | status flag at its default |
| 148 | `ISPOSTDATED` | No | yes |
| 149 | `USETRACKINGNUMBER` | No | status flag at its default |
| 150 | `ISINVOICE` | Yes | yes |
| 151 | `MFGJOURNAL` | No | status flag at its default |
| 152 | `HASDISCOUNTS` | No | status flag at its default |
| 153 | `ASPAYSLIP` | No | status flag at its default |
| 154 | `ISCOSTCENTRE` | No | status flag at its default |
| 155 | `ISSTXNONREALIZEDVCH` | No | status flag at its default |
| 156 | `ISEXCISEMANUFACTURERON` | No | status flag at its default |
| 157 | `ISBLANKCHEQUE` | No | status flag at its default |
| 158 | `ISVOID` | No | yes |
| 159 | `ORDERLINESTATUS` | No | status flag at its default |
| 160 | `VATISAGNSTCANCSALES` | No | status flag at its default |
| 161 | `VATISPURCEXEMPTED` | No | status flag at its default |
| 162 | `ISVATRESTAXINVOICE` | No | status flag at its default |
| 163 | `VATISASSESABLECALCVCH` | No | status flag at its default |
| 164 | `ISVATDUTYPAID` | Yes | status flag at its default |
| 165 | `ISDELIVERYSAMEASCONSIGNEE` | No | status flag at its default |
| 166 | `ISDISPATCHSAMEASCONSIGNOR` | No | status flag at its default |
| 167 | `ISDELETEDVCHRETAINED` | No | status flag at its default |
| 168 | `VCHONLYADDLINFOUPDATED` | No | status flag at its default |
| 169 | `CHANGEVCHMODE` | No | status flag at its default |
| 170 | `RESETIRNQRCODE` | No | status flag at its default |
| 171 | `ALTERID` | 1 | yes |
| 172 | `MASTERID` | 1 | yes |
| 173 | `VOUCHERKEY` | 199101798940680 | yes |
| 174 | `VOUCHERRETAINKEY` | 1 | yes |
| 175 | `VOUCHERNUMBERSERIES` | Default | yes |
| 176 | `EWAYBILLDETAILS.LIST/CONSIGNORADDRESS.LIST/CONSIGNORADDRESS` | Plot 18, Peenya Industrial Area, Bengaluru | D · e-Way consignor = our company address |
| 177 | `EWAYBILLDETAILS.LIST/CONSIGNEEADDRESS.LIST/CONSIGNEEADDRESS` | 12, 3rd Main, Rajajinagar Industrial Estate, Bengaluru | D · e-Way consignee = buyer address |
| 178 | `EWAYBILLDETAILS.LIST/DOCUMENTTYPE` | Tax Invoice | yes |
| 179 | `EWAYBILLDETAILS.LIST/CONSIGNEEPINCODE` | 560044 | C · consignee (consignee_pincode) |
| 180 | `EWAYBILLDETAILS.LIST/SUBTYPE` | Supply | yes |
| 181 | `EWAYBILLDETAILS.LIST/CONSIGNORPINCODE` | 560058 | D · e-Way consignor PIN = company |
| 182 | `EWAYBILLDETAILS.LIST/SHIPPEDFROMSTATE` | Karnataka | D · e-Way ship-from state |
| 183 | `EWAYBILLDETAILS.LIST/SHIPPEDTOSTATE` | Karnataka | D · e-Way ship-to state |
| 184 | `EWAYBILLDETAILS.LIST/ISCANCELLED` | No | yes |
| 185 | `EWAYBILLDETAILS.LIST/IGNOREGSTINVALIDATION` | No | status flag at its default |
| 186 | `EWAYBILLDETAILS.LIST/ISCANCELPENDING` | No | status flag at its default |
| 187 | `EWAYBILLDETAILS.LIST/IGNOREGENERATIONVALIDATION` | No | status flag at its default |
| 188 | `EWAYBILLDETAILS.LIST/ISEXPORTEDFORGENERATION` | No | status flag at its default |
| 189 | `EWAYBILLDETAILS.LIST/INTRASTATEAPPLICABILITY` | No | **not explained**: the company has e-Way Bill applicable, intrastate Yes (setup_03); see ../fields.md G |
| 190 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/OLDVEHICLETYPE` | Not Applicable | D · vehicle type, not applicable |
| 191 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/IGNOREVEHICLENOVALIDATION` | No | status flag at its default |
| 192 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/ISTRANSIDPENDING` | No | status flag at its default |
| 193 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/ISTRANSIDUPDATED` | No | status flag at its default |
| 194 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/IGNORETRANSIDVALIDATION` | No | status flag at its default |
| 195 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/ISEXPORTEDFORTRANSPORTERID` | No | status flag at its default |
| 196 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/ISPARTBPENDING` | No | status flag at its default |
| 197 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/ISPARTBUPDATED` | No | status flag at its default |
| 198 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/IGNOREPARTBVALIDATION` | No | status flag at its default |
| 199 | `EWAYBILLDETAILS.LIST/TRANSPORTDETAILS.LIST/ISEXPORTEDFORPARTB` | No | status flag at its default |
| 200 | `ALLINVENTORYENTRIES.LIST/STOCKITEMNAME` | Hydraulic Valve | yes |
| 201 | `ALLINVENTORYENTRIES.LIST/GSTOVRDNISREVCHARGEAPPL` | Not Applicable | G · item reverse charge, not applicable |
| 202 | `ALLINVENTORYENTRIES.LIST/GSTOVRDNTAXABILITY` | Taxable | yes |
| 203 | `ALLINVENTORYENTRIES.LIST/GSTSOURCETYPE` | Stock Item | yes |
| 204 | `ALLINVENTORYENTRIES.LIST/GSTITEMSOURCE` | Hydraulic Valve | G · GST rate taken from the stock item |
| 205 | `ALLINVENTORYENTRIES.LIST/HSNSOURCETYPE` | Stock Item | yes |
| 206 | `ALLINVENTORYENTRIES.LIST/HSNITEMSOURCE` | Hydraulic Valve | G · HSN taken from the stock item |
| 207 | `ALLINVENTORYENTRIES.LIST/GSTOVRDNTYPEOFSUPPLY` | Goods | yes |
| 208 | `ALLINVENTORYENTRIES.LIST/GSTRATEINFERAPPLICABILITY` | As per Masters/Company | G · rate as per masters |
| 209 | `ALLINVENTORYENTRIES.LIST/GSTHSNNAME` | 8481 | yes |
| 210 | `ALLINVENTORYENTRIES.LIST/GSTHSNINFERAPPLICABILITY` | As per Masters/Company | G · HSN as per masters |
| 211 | `ALLINVENTORYENTRIES.LIST/ISDEEMEDPOSITIVE` | No | yes |
| 212 | `ALLINVENTORYENTRIES.LIST/ISGSTASSESSABLEVALUEOVERRIDDEN` | No | status flag at its default |
| 213 | `ALLINVENTORYENTRIES.LIST/STRDISGSTAPPLICABLE` | No | status flag at its default |
| 214 | `ALLINVENTORYENTRIES.LIST/CONTENTNEGISPOS` | No | status flag at its default |
| 215 | `ALLINVENTORYENTRIES.LIST/ISLASTDEEMEDPOSITIVE` | No | status flag at its default |
| 216 | `ALLINVENTORYENTRIES.LIST/ISAUTONEGATE` | No | status flag at its default |
| 217 | `ALLINVENTORYENTRIES.LIST/ISCUSTOMSCLEARANCE` | No | status flag at its default |
| 218 | `ALLINVENTORYENTRIES.LIST/ISTRACKCOMPONENT` | No | status flag at its default |
| 219 | `ALLINVENTORYENTRIES.LIST/ISTRACKPRODUCTION` | No | status flag at its default |
| 220 | `ALLINVENTORYENTRIES.LIST/ISPRIMARYITEM` | No | status flag at its default |
| 221 | `ALLINVENTORYENTRIES.LIST/ISSCRAP` | No | status flag at its default |
| 222 | `ALLINVENTORYENTRIES.LIST/RATE` | 5000.00/NOS | yes |
| 223 | `ALLINVENTORYENTRIES.LIST/AMOUNT` | 500000.00 | yes |
| 224 | `ALLINVENTORYENTRIES.LIST/ACTUALQTY` | 100 NOS | yes |
| 225 | `ALLINVENTORYENTRIES.LIST/BILLEDQTY` | 100 NOS | yes |
| 226 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/GODOWNNAME` | Main Location | yes |
| 227 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/BATCHNAME` | Primary Batch | yes |
| 228 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/INDENTNO` | Not Applicable | G · batch: no indent |
| 229 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/ORDERNO` | Not Applicable | G · batch: no order |
| 230 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/TRACKINGNUMBER` | Not Applicable | G · batch: no tracking no. |
| 231 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/DYNAMICCSTISCLEARED` | No | status flag at its default |
| 232 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/AMOUNT` | 500000.00 | yes |
| 233 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/ACTUALQTY` | 100 NOS | yes |
| 234 | `ALLINVENTORYENTRIES.LIST/BATCHALLOCATIONS.LIST/BILLEDQTY` | 100 NOS | yes |
| 235 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/OLDAUDITENTRYIDS.LIST/OLDAUDITENTRYIDS` | -1 | audit trail id, none yet |
| 236 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/LEDGERNAME` | Sales – Domestic | yes |
| 237 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/GSTCLASS` | Not Applicable | GST class, not applicable |
| 238 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/ISDEEMEDPOSITIVE` | No | yes |
| 239 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/LEDGERFROMITEM` | No | status flag at its default |
| 240 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/REMOVEZEROENTRIES` | No | status flag at its default |
| 241 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/ISPARTYLEDGER` | No | status flag at its default |
| 242 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/GSTOVERRIDDEN` | No | status flag at its default |
| 243 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/ISGSTASSESSABLEVALUEOVERRIDDEN` | No | status flag at its default |
| 244 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/STRDISGSTAPPLICABLE` | No | status flag at its default |
| 245 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/STRDGSTISPARTYLEDGER` | No | status flag at its default |
| 246 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/STRDGSTISDUTYLEDGER` | No | status flag at its default |
| 247 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/CONTENTNEGISPOS` | No | status flag at its default |
| 248 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/ISLASTDEEMEDPOSITIVE` | No | status flag at its default |
| 249 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/ISCAPVATTAXALTERED` | No | status flag at its default |
| 250 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/ISCAPVATNOTCLAIMED` | No | status flag at its default |
| 251 | `ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST/AMOUNT` | 500000.00 | yes |
| 252 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEDUTYHEAD` | CGST | yes |
| 253 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEVALUATIONTYPE` | Based on Value | G · rate per tax head: based on value |
| 254 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATE` | 9 | yes |
| 255 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEDUTYHEAD` | SGST/UTGST | yes |
| 256 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEVALUATIONTYPE` | Based on Value | G · rate per tax head: based on value |
| 257 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATE` | 9 | yes |
| 258 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEDUTYHEAD` | IGST | yes |
| 259 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEVALUATIONTYPE` | Based on Value | G · rate per tax head: based on value |
| 260 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATE` | 18 | yes |
| 261 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEDUTYHEAD` | Cess | yes |
| 262 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEVALUATIONTYPE` | Not Applicable | G · rate per tax head: based on value |
| 263 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEDUTYHEAD` | State Cess | yes |
| 264 | `ALLINVENTORYENTRIES.LIST/RATEDETAILS.LIST/GSTRATEVALUATIONTYPE` | Based on Value | G · rate per tax head: based on value |
| 265 | `LEDGERENTRIES.LIST/OLDAUDITENTRYIDS.LIST/OLDAUDITENTRYIDS` | -1 | audit trail id, none yet |
| 266 | `LEDGERENTRIES.LIST/LEDGERNAME` | Ganesh Engineering | yes |
| 267 | `LEDGERENTRIES.LIST/GSTCLASS` | Not Applicable | GST class, not applicable |
| 268 | `LEDGERENTRIES.LIST/ISDEEMEDPOSITIVE` | Yes | yes |
| 269 | `LEDGERENTRIES.LIST/LEDGERFROMITEM` | No | status flag at its default |
| 270 | `LEDGERENTRIES.LIST/REMOVEZEROENTRIES` | No | status flag at its default |
| 271 | `LEDGERENTRIES.LIST/ISPARTYLEDGER` | Yes | status flag at its default |
| 272 | `LEDGERENTRIES.LIST/GSTOVERRIDDEN` | No | status flag at its default |
| 273 | `LEDGERENTRIES.LIST/ISGSTASSESSABLEVALUEOVERRIDDEN` | No | status flag at its default |
| 274 | `LEDGERENTRIES.LIST/STRDISGSTAPPLICABLE` | No | status flag at its default |
| 275 | `LEDGERENTRIES.LIST/STRDGSTISPARTYLEDGER` | No | status flag at its default |
| 276 | `LEDGERENTRIES.LIST/STRDGSTISDUTYLEDGER` | No | status flag at its default |
| 277 | `LEDGERENTRIES.LIST/CONTENTNEGISPOS` | No | status flag at its default |
| 278 | `LEDGERENTRIES.LIST/ISLASTDEEMEDPOSITIVE` | Yes | status flag at its default |
| 279 | `LEDGERENTRIES.LIST/ISCAPVATTAXALTERED` | No | status flag at its default |
| 280 | `LEDGERENTRIES.LIST/ISCAPVATNOTCLAIMED` | No | status flag at its default |
| 281 | `LEDGERENTRIES.LIST/AMOUNT` | -590000.00 | yes |
| 282 | `LEDGERENTRIES.LIST/BILLALLOCATIONS.LIST/NAME` | SI/26-27/0420 | yes |
| 283 | `LEDGERENTRIES.LIST/BILLALLOCATIONS.LIST/BILLCREDITPERIOD` | 30 Days {JD: 46357, P: 30 Days} | yes |
| 284 | `LEDGERENTRIES.LIST/BILLALLOCATIONS.LIST/BILLTYPE` | New Ref | yes |
| 285 | `LEDGERENTRIES.LIST/BILLALLOCATIONS.LIST/TDSDEDUCTEEISSPECIALRATE` | No | status flag at its default |
| 286 | `LEDGERENTRIES.LIST/BILLALLOCATIONS.LIST/AMOUNT` | -590000.00 | yes |
| 287 | `LEDGERENTRIES.LIST/OLDAUDITENTRYIDS.LIST/OLDAUDITENTRYIDS` | -1 | audit trail id, none yet |
| 288 | `LEDGERENTRIES.LIST/ROUNDTYPE` | Not Applicable | yes |
| 289 | `LEDGERENTRIES.LIST/LEDGERNAME` | Output CGST | yes |
| 290 | `LEDGERENTRIES.LIST/GSTCLASS` | Not Applicable | GST class, not applicable |
| 291 | `LEDGERENTRIES.LIST/ISDEEMEDPOSITIVE` | No | yes |
| 292 | `LEDGERENTRIES.LIST/LEDGERFROMITEM` | No | status flag at its default |
| 293 | `LEDGERENTRIES.LIST/REMOVEZEROENTRIES` | No | status flag at its default |
| 294 | `LEDGERENTRIES.LIST/ISPARTYLEDGER` | No | status flag at its default |
| 295 | `LEDGERENTRIES.LIST/GSTOVERRIDDEN` | No | status flag at its default |
| 296 | `LEDGERENTRIES.LIST/ISGSTASSESSABLEVALUEOVERRIDDEN` | No | status flag at its default |
| 297 | `LEDGERENTRIES.LIST/STRDISGSTAPPLICABLE` | No | status flag at its default |
| 298 | `LEDGERENTRIES.LIST/STRDGSTISPARTYLEDGER` | No | status flag at its default |
| 299 | `LEDGERENTRIES.LIST/STRDGSTISDUTYLEDGER` | No | status flag at its default |
| 300 | `LEDGERENTRIES.LIST/CONTENTNEGISPOS` | No | status flag at its default |
| 301 | `LEDGERENTRIES.LIST/ISLASTDEEMEDPOSITIVE` | No | status flag at its default |
| 302 | `LEDGERENTRIES.LIST/ISCAPVATTAXALTERED` | No | status flag at its default |
| 303 | `LEDGERENTRIES.LIST/ISCAPVATNOTCLAIMED` | No | status flag at its default |
| 304 | `LEDGERENTRIES.LIST/AMOUNT` | 45000.00 | yes |
| 305 | `LEDGERENTRIES.LIST/VATEXPAMOUNT` | 45000.00 | yes |
| 306 | `LEDGERENTRIES.LIST/OLDAUDITENTRYIDS.LIST/OLDAUDITENTRYIDS` | -1 | audit trail id, none yet |
| 307 | `LEDGERENTRIES.LIST/ROUNDTYPE` | Not Applicable | yes |
| 308 | `LEDGERENTRIES.LIST/LEDGERNAME` | Output SGST | yes |
| 309 | `LEDGERENTRIES.LIST/GSTCLASS` | Not Applicable | GST class, not applicable |
| 310 | `LEDGERENTRIES.LIST/ISDEEMEDPOSITIVE` | No | yes |
| 311 | `LEDGERENTRIES.LIST/LEDGERFROMITEM` | No | status flag at its default |
| 312 | `LEDGERENTRIES.LIST/REMOVEZEROENTRIES` | No | status flag at its default |
| 313 | `LEDGERENTRIES.LIST/ISPARTYLEDGER` | No | status flag at its default |
| 314 | `LEDGERENTRIES.LIST/GSTOVERRIDDEN` | No | status flag at its default |
| 315 | `LEDGERENTRIES.LIST/ISGSTASSESSABLEVALUEOVERRIDDEN` | No | status flag at its default |
| 316 | `LEDGERENTRIES.LIST/STRDISGSTAPPLICABLE` | No | status flag at its default |
| 317 | `LEDGERENTRIES.LIST/STRDGSTISPARTYLEDGER` | No | status flag at its default |
| 318 | `LEDGERENTRIES.LIST/STRDGSTISDUTYLEDGER` | No | status flag at its default |
| 319 | `LEDGERENTRIES.LIST/CONTENTNEGISPOS` | No | status flag at its default |
| 320 | `LEDGERENTRIES.LIST/ISLASTDEEMEDPOSITIVE` | No | status flag at its default |
| 321 | `LEDGERENTRIES.LIST/ISCAPVATTAXALTERED` | No | status flag at its default |
| 322 | `LEDGERENTRIES.LIST/ISCAPVATNOTCLAIMED` | No | status flag at its default |
| 323 | `LEDGERENTRIES.LIST/AMOUNT` | 45000.00 | yes |
| 324 | `LEDGERENTRIES.LIST/VATEXPAMOUNT` | 45000.00 | yes |
| 325 | `GST.LIST/PURPOSETYPE` | GST | G · GST classification block |
| 326 | `GST.LIST/STAT.LIST/PURPOSETYPE` | GST | G · GST classification block |
| 327 | `GST.LIST/STAT.LIST/STATKEY` | 2026·205·Outward Invoice·SI/26-27/0420 | yes |
| 328 | `GST.LIST/STAT.LIST/ISFETCHEDONLY` | No | status flag at its default |
| 329 | `GST.LIST/STAT.LIST/ISDELETED` | No | yes |
