import tempfile, subprocess, sys, json, csv, unittest
from pathlib import Path
import numpy as np
from analysis_report import features

class Checks(unittest.TestCase):
    def test_spectrum(self):
        for freq,band in zip([40,100,440,1000,3000,6000,12000],range(7)):
            x=np.sin(2*np.pi*freq*np.arange(48000)/48000)
            m=features(np.column_stack((x,-x)))
            self.assertTrue(np.isfinite(m).all())
            self.assertEqual(m[3:10].argmax(),band)
            self.assertAlmostEqual(m[0],-3.01,places=2)
            self.assertLess(abs(m[2]-freq),20)
            if freq==440: self.assertEqual(m[10:22].argmax(),9)

    def test_silence(self):
        with tempfile.TemporaryDirectory() as d:
            f=Path(d)/'silent.wav'
            subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','anullsrc','-t','6',str(f)],check=True)
            out=Path(d)/'out'
            cmd=[sys.executable,'-Werror::RuntimeWarning',str(Path(__file__).with_name('beats.py')),str(f),'--out',str(out),'--full','--anchor','1','--bpm','120']
            subprocess.run(cmd,check=True)
            self.assertEqual(json.loads((out/'analysis.json').read_text())['candidates'],[])
            self.assertTrue(np.isfinite(np.loadtxt(out/'features.csv',delimiter=',',skiprows=1)).all())
            with (out/'beats.csv').open() as b:
                self.assertEqual([int(i['frame']) for i in csv.DictReader(b)],list(range(0,180,15)))
            self.assertNotEqual(subprocess.run(cmd,capture_output=True).returncode,0)

if __name__=='__main__': unittest.main()
