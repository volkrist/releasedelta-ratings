import sys, unittest, os, json, tempfile
from unittest.mock import patch
from pathlib import Path
import release_check as rc

class Job(unittest.TestCase):
    def setUp(self):
        self.data, self.n = rc.prepare(rc.DEMO, "2.4", "2.5")
        self.result = {"baseline":{"reviews":5},"current":{"reviews":5},"issues":[{"topic":"Stability","before":0,"now":2,"beforePercent":0,"nowPercent":40,"changePoints":40},{"topic":"Sign-in","before":0,"now":1,"beforePercent":0,"nowPercent":20,"changePoints":20},{"topic":"Ads","before":1,"now":0,"beforePercent":20,"nowPercent":0,"changePoints":-20}]}

    def test_demo(self):
        self.assertEqual(self.n, 0)
        self.assertIn("+40.0 percentage points", rc.report(self.data))
        self.assertIn("Stability | 0 → 2", rc.report(self.data, self.result))
        self.assertIn("Sign-in | 0 → 1", rc.report(self.data, self.result))
        self.assertNotIn("Too many ads", rc.report(self.data, self.result))
        self.assertNotIn("Ads |", rc.report(self.data, self.result))

    def test_scrub(self):
        d, blocked = rc.prepare('\ufeffversion,rating,text,author\r\n2.4,5,"nice, easy",Eve\r\n2.5,1,"bob@example.org",Bob', "2.4","2.5")
        self.assertEqual(blocked,1)
        self.assertEqual(d["baseline"], [{"rating":5,"text":"nice, easy"}])
        self.assertNotIn("Bob", str(d))
        self.assertNotIn("example.org", rc.report(d))

    def test_filters(self):
        short = 'version,rating,text\n2.4,1,X\n2.5,5,Y\n'
        for bad in [short.replace('2.4','2.5'),short.replace('2.5','2.6'),short.replace('1,X','0,X'),
                    short.replace('5,Y','6,Y'),short.replace('5,Y','5,Y,Z'),short.replace('5,Y','5'),
                    rc.DEMO.replace('f,2.5','a,2.5'),short.replace('text','rating'),
                    'version,country,rating,text\n2.4,GB,1,X\n2.5,US,5,Y\n',
                    short.replace(',X',','+'😀'*5001),short+'2.5,4,Z\n'*5000,
                    short+('2.5,1,'+'x'*9950+'\n')*430]:
            with self.assertRaises(ValueError):
                rc.prepare(bad, '2.4','2.5')

    def test_no_network_by_default(self):
        with patch.object(sys,'argv',['release_check.py']),patch.object(rc,'request_once') as send,patch.object(sys,'stdout'):
            rc.main()
            send.assert_not_called()
        with self.assertRaises(ValueError),patch.object(sys,"argv",["release_check.py","--send"]):
            rc.main()

    def test_stop_before_request(self):
        with tempfile.TemporaryDirectory() as root,patch.object(rc,'request_once') as send:
            p = Path(root) / 'rd.csv'
            args=['release_check.py',str(p),'--before','2.4','--after','2.5','--send']
            for content, opts in [(rc.DEMO,[]),(rc.DEMO.replace('Great','name@example.org'),['--anonymized']),
                               ('version,rating,text\n2.4,1,\n2.5,5,\n',['--anonymized'])]:
                p.write_text(content, encoding='utf-8')
                with self.assertRaises(ValueError),patch.object(sys,'argv',args+opts),patch.object(sys,'stderr'):
                    rc.main()
            send.assert_not_called()

    def test_one_call(self):
        with patch.dict(os.environ,{"RAPIDAPI_KEY":"example"}),patch.object(rc.http.client,"HTTPSConnection") as ctor:
            conn=ctor.return_value
            rep=conn.getresponse.return_value
            rep.status=200
            rep.read.return_value=json.dumps(self.result).encode()
            self.assertEqual(rc.request_once(self.data),self.result)
            ctor.assert_called_once_with("releasedelta-app-review-analytics.p.rapidapi.com",timeout=30)
            conn.request.assert_called_once()
            self.assertEqual(conn.request.call_args.args,("POST","/v1/compare"))
            self.assertEqual(json.loads(conn.request.call_args.kwargs["body"]),self.data)
            self.assertEqual(conn.request.call_args.kwargs["headers"]["X-RapidAPI-Key"],"example")
            conn.close.assert_called_once()

    def test_redirect_and_quota(self):
        for status in (303,307,401,403,429,500):
            with patch.dict(os.environ,{"RAPIDAPI_KEY":"example"}),patch.object(rc.http.client,"HTTPSConnection") as ctor:
                conn=ctor.return_value
                conn.getresponse.return_value.status=status
                with self.assertRaisesRegex(ValueError,str(status)):
                    rc.request_once(self.data)
                conn.request.assert_called_once()
                conn.close.assert_called_once()

    def test_count_mismatch(self):
        self.result['current']['reviews']=4
        with self.assertRaises(ValueError):
            rc.report(self.data,self.result)

if __name__ == "__main__":
    unittest.main()
