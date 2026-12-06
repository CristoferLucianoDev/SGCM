using System.Text.RegularExpressions;
using SGCM.Data.Domain.Identity.Users;
using Shouldly;

namespace SGCM.Test.Unit.Domain.Identity.Users;

public sealed class AutomaticDoctorAccountTests
{
    [Theory]
    [InlineData(1, "medico1@sgcm.com.do", "sgcm#0001")]
    [InlineData(2, "medico2@sgcm.com.do", "sgcm#0002")]
    [InlineData(12, "medico12@sgcm.com.do", "sgcm#0012")]
    [InlineData(9999, "medico9999@sgcm.com.do", "sgcm#9999")]
    [InlineData(10000, "medico10000@sgcm.com.do", "sgcm#10000")]
    public void El_numero_define_el_correo_y_la_contrasena(int number, string email, string password)
    {
        AutomaticDoctorAccount.EmailFor(number).ShouldBe(email);
        AutomaticDoctorAccount.PasswordFor(number).ShouldBe(password);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(AutomaticDoctorAccount.MaxNumber + 1)]
    [InlineData(int.MaxValue)]
    public void Un_numero_fuera_de_rango_se_rechaza(int number)
    {
        Should.Throw<ArgumentOutOfRangeException>(() => AutomaticDoctorAccount.EmailFor(number));
        Should.Throw<ArgumentOutOfRangeException>(() => AutomaticDoctorAccount.PasswordFor(number));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(37)]
    [InlineData(123456789)]
    [InlineData(AutomaticDoctorAccount.MaxNumber)]
    public void El_patron_reconoce_los_correos_generados_y_extrae_su_numero(int number)
    {
        var match = Regex.Match(AutomaticDoctorAccount.EmailFor(number), AutomaticDoctorAccount.EmailPattern);

        match.Success.ShouldBeTrue();
        match.Groups[1].Value.ShouldBe(number.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    [Theory]
    [InlineData("medico@sgcm.com.do")]
    [InlineData("medico3@correo.com")]
    [InlineData("otro-medico3@sgcm.com.do")]
    [InlineData("medico3@sgcm.com.do.evil.com")]
    [InlineData("medico3@sgcmxcom.do")]
    [InlineData("medico1234567890@sgcm.com.do")]
    public void El_patron_ignora_los_correos_que_no_son_automaticos(string email)
    {
        Regex.IsMatch(email, AutomaticDoctorAccount.EmailPattern).ShouldBeFalse();
    }

    [Fact]
    public void El_mayor_numero_admitido_genera_un_correo_y_una_contrasena_validos()
    {
        AutomaticDoctorAccount.EmailFor(AutomaticDoctorAccount.MaxNumber).ShouldBe("medico999999999@sgcm.com.do");
        AutomaticDoctorAccount.PasswordFor(AutomaticDoctorAccount.MaxNumber).ShouldBe("sgcm#999999999");
        Password.Create(AutomaticDoctorAccount.PasswordFor(AutomaticDoctorAccount.MaxNumber)).IsSuccess.ShouldBeTrue();
        // El número siguiente al mayor siempre cabe en un entero.
        (AutomaticDoctorAccount.MaxNumber + 1).ShouldBeLessThan(int.MaxValue);
    }

    [Theory]
    [InlineData("medico1@sgcm.com.do", true)]
    [InlineData("medico999999999@sgcm.com.do", true)]
    [InlineData("medico@sgcm.com.do", false)]
    [InlineData("medico1000000000@sgcm.com.do", false)]
    [InlineData("medico1@correo.com", false)]
    [InlineData("xmedico1@sgcm.com.do", false)]
    public void IsAutomaticEmail_reconoce_solo_los_correos_con_la_forma_automatica(string email, bool expected)
    {
        AutomaticDoctorAccount.IsAutomaticEmail(email).ShouldBe(expected);
    }

    [Fact]
    public void Las_contrasenas_generadas_cumplen_la_politica()
    {
        Password.Create(AutomaticDoctorAccount.PasswordFor(1)).IsSuccess.ShouldBeTrue();
    }
}
